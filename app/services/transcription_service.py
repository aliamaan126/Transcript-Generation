import asyncio
import uuid
from collections import Counter
from typing import Dict, Optional

from deepgram import (
    DeepgramClient,
    DeepgramClientOptions,
    LiveTranscriptionEvents,
    LiveOptions,
)

from app.core.config import settings
from app.models.transcription import SessionStatus


class TranscriptionSession:
    def __init__(self, session_id: str) -> None:
        self.session_id = session_id
        self.status = SessionStatus.CREATED
        self.dg_connection = None
        self.queue: asyncio.Queue = asyncio.Queue()
        self.transcript_count: int = 0


class TranscriptionService:
    def __init__(self) -> None:
        self._sessions: Dict[str, TranscriptionSession] = {}

    # ------------------------------------------------------------------ #
    #  Session lifecycle                                                   #
    # ------------------------------------------------------------------ #

    def create_session(self) -> str:
        session_id = str(uuid.uuid4())
        self._sessions[session_id] = TranscriptionSession(session_id)
        return session_id

    def get_session(self, session_id: str) -> Optional[TranscriptionSession]:
        return self._sessions.get(session_id)

    def list_sessions(self) -> list:
        return [
            {"session_id": s.session_id, "status": s.status, "transcript_count": s.transcript_count}
            for s in self._sessions.values()
        ]

    # ------------------------------------------------------------------ #
    #  Deepgram connection                                                 #
    # ------------------------------------------------------------------ #

    async def connect_deepgram(self, session_id: str, channels: int = 1) -> bool:
        """
        Connect to Deepgram live transcription.

        channels=1 → mono (mic-only or system-only), standard diarization.
        channels=2 → stereo interleaved PCM (mic=ch0, system=ch1).
                     Deepgram processes each channel independently so that
                     channel 0 is always "You" and channel 1 is diarized
                     into however many remote speakers are present.
        """
        session = self._sessions.get(session_id)
        if not session:
            return False

        multichannel = channels > 1

        config = DeepgramClientOptions(options={"keepalive": "true"})
        client = DeepgramClient(api_key=settings.DEEPGRAM_API_KEY, config=config)
        connection = client.listen.asynclive.v("1")

        # ---- event handlers ------------------------------------------------

        async def on_open(self, open_response=None, **kwargs):  # noqa: N803
            await session.queue.put({
                "type": "status",
                "session_id": session_id,
                "message": "Connected to Deepgram — ready to transcribe",
            })

        async def on_transcript(self, result=None, **kwargs):  # noqa: N803
            if result is None:
                return
            try:
                # ---- Resolve channel index --------------------------------
                # For multichannel responses, result.channel_index is a list
                # like [0, 0] (channel_num, alt_num).  Try the attribute first;
                # fall back to the raw dict so that Pydantic aliasing or
                # SDK version differences don't silently return None.
                channel_idx = 0
                raw_idx = getattr(result, "channel_index", None)
                if raw_idx is None:
                    try:
                        raw_idx = result.to_dict().get("channel_index")
                    except Exception:
                        pass
                if isinstance(raw_idx, (list, tuple)) and len(raw_idx) > 0:
                    channel_idx = int(raw_idx[0])
                elif isinstance(raw_idx, int):
                    channel_idx = raw_idx

                alternative = result.channel.alternatives[0]
                sentence: str = alternative.transcript
                if not sentence.strip():
                    return

                words_data = []
                for w in (alternative.words or []):
                    words_data.append({
                        "word": w.word,
                        "start": w.start,
                        "end": w.end,
                        "confidence": w.confidence,
                        "speaker": getattr(w, "speaker", None),
                        "punctuated_word": getattr(w, "punctuated_word", w.word),
                    })

                # Dominant speaker = most common speaker ID across all words
                # (majority vote is more robust than first-word attribution).
                speakers = [w["speaker"] for w in words_data if w["speaker"] is not None]
                if speakers:
                    primary_speaker = Counter(speakers).most_common(1)[0][0]
                else:
                    primary_speaker = None

                session.transcript_count += 1
                await session.queue.put({
                    "type": "transcript",
                    "session_id": session_id,
                    "channel_index": channel_idx,
                    "is_final": result.is_final,
                    "transcript": sentence,
                    "speaker": primary_speaker,
                    "words": words_data,
                    "confidence": alternative.confidence,
                    "start": result.start,
                    "duration": result.duration,
                })
            except Exception as exc:
                await session.queue.put({
                    "type": "error",
                    "session_id": session_id,
                    "message": f"Transcript parse error: {exc}",
                })

        async def on_utterance_end(self, utterance_end=None, **kwargs):  # noqa: N803
            await session.queue.put({
                "type": "utterance_end",
                "session_id": session_id,
            })

        async def on_error(self, error=None, **kwargs):  # noqa: N803
            await session.queue.put({
                "type": "error",
                "session_id": session_id,
                "message": str(error),
            })

        async def on_close(self, close_response=None, **kwargs):  # noqa: N803
            await session.queue.put({
                "type": "status",
                "session_id": session_id,
                "message": "Deepgram connection closed",
            })

        # ---- register handlers --------------------------------------------

        connection.on(LiveTranscriptionEvents.Open, on_open)
        connection.on(LiveTranscriptionEvents.Transcript, on_transcript)
        connection.on(LiveTranscriptionEvents.UtteranceEnd, on_utterance_end)
        connection.on(LiveTranscriptionEvents.Error, on_error)
        connection.on(LiveTranscriptionEvents.Close, on_close)

        # ---- Deepgram options -----------------------------------------
        #
        # multichannel=True  → process each channel independently.
        # diarize=True       → identify individual speakers within each channel.
        # Combined effect:
        #   channel 0 (mic)    → 1 speaker ("You")
        #   channel 1 (system) → N speakers ("Remote 1", "Remote 2", …)
        # ----------------------------------------------------------------

        options = LiveOptions(
            model="nova-2",
            language="en-US",
            smart_format=True,
            diarize=True,
            multichannel=multichannel,
            encoding="linear16",
            channels=channels,
            sample_rate=16000,
            interim_results=True,
            utterance_end_ms="1000",
            vad_events=True,
            endpointing=300,
        )

        started = await connection.start(options)
        if not started:
            return False

        session.dg_connection = connection
        session.status = SessionStatus.ACTIVE
        return True

    # ------------------------------------------------------------------ #
    #  Audio streaming                                                     #
    # ------------------------------------------------------------------ #

    async def send_audio(self, session_id: str, audio_data: bytes) -> bool:
        session = self._sessions.get(session_id)
        if not session or not session.dg_connection:
            return False
        await session.dg_connection.send(audio_data)
        return True

    # ------------------------------------------------------------------ #
    #  Stop                                                                #
    # ------------------------------------------------------------------ #

    async def stop_session(self, session_id: str) -> bool:
        session = self._sessions.get(session_id)
        if not session:
            return False

        if session.dg_connection:
            await session.dg_connection.finish()
            session.dg_connection = None

        session.status = SessionStatus.STOPPED
        await session.queue.put({"type": "stop", "session_id": session_id})
        return True


transcription_service = TranscriptionService()

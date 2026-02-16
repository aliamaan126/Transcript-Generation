import asyncio

from fastapi import APIRouter, HTTPException, Query, WebSocket, WebSocketDisconnect

from app.models.transcription import (
    SessionInfoResponse,
    SessionStatus,
    StartSessionResponse,
    StopSessionResponse,
)
from app.services.transcription_service import transcription_service
from app.websocket.manager import manager

router = APIRouter()


# --------------------------------------------------------------------------- #
#  REST endpoints — API-based session control                                  #
# --------------------------------------------------------------------------- #


@router.post("/transcription/start", response_model=StartSessionResponse)
async def start_session():
    """Create a new transcription session. Returns a session_id that the
    client uses to open the WebSocket and begin streaming audio."""
    session_id = transcription_service.create_session()
    return StartSessionResponse(
        session_id=session_id,
        status=SessionStatus.CREATED,
        message="Session created. Connect to /api/v1/ws/{session_id} to stream audio.",
    )


@router.post("/transcription/stop/{session_id}", response_model=StopSessionResponse)
async def stop_session(session_id: str):
    """Stop an active transcription session and close the Deepgram connection."""
    session = transcription_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    await transcription_service.stop_session(session_id)
    return StopSessionResponse(
        session_id=session_id,
        status=SessionStatus.STOPPED,
        message="Session stopped successfully.",
    )


@router.get("/transcription/sessions/{session_id}", response_model=SessionInfoResponse)
async def get_session(session_id: str):
    """Get status and transcript count for a session."""
    session = transcription_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    return SessionInfoResponse(
        session_id=session_id,
        status=session.status,
        transcript_count=session.transcript_count,
    )


# --------------------------------------------------------------------------- #
#  WebSocket endpoint                                                          #
# --------------------------------------------------------------------------- #


@router.websocket("/ws/{session_id}")
async def websocket_transcription(
    websocket: WebSocket,
    session_id: str,
    channels: int = Query(default=1),
):
    """
    Bidirectional WebSocket for a transcription session.

    - Client → server: raw PCM audio bytes (linear16, 16 kHz, 1 or 2 channels).
    - Server → client: JSON transcript / status / error messages.

    Pass ?channels=2 when streaming stereo (mic=ch0, system=ch1) for multichannel
    diarization. The session must be created via POST /transcription/start first.
    """
    session = transcription_service.get_session(session_id)
    if not session:
        await websocket.close(code=4004, reason="Session not found. Call POST /transcription/start first.")
        return

    await websocket.accept()
    await manager.connect(session_id, websocket)

    # Connect to Deepgram for this session (multichannel when channels=2)
    connected = await transcription_service.connect_deepgram(session_id, channels=channels)
    if not connected:
        await websocket.send_json({
            "type": "error",
            "session_id": session_id,
            "message": "Failed to connect to Deepgram. Check your API key.",
        })
        await websocket.close()
        manager.disconnect(session_id)
        return

    # ------------------------------------------------------------------ #
    #  Concurrent tasks: receive audio / forward transcripts              #
    # ------------------------------------------------------------------ #

    async def receive_audio():
        """Read binary audio frames from the client and forward to Deepgram."""
        try:
            while True:
                data = await websocket.receive_bytes()
                await transcription_service.send_audio(session_id, data)
        except WebSocketDisconnect:
            pass
        except Exception:
            pass
        finally:
            await transcription_service.stop_session(session_id)

    async def forward_transcripts():
        """Read from the session queue and push JSON messages to the client."""
        try:
            while True:
                message = await session.queue.get()
                if message.get("type") == "stop":
                    break
                await websocket.send_json(message)
        except Exception:
            pass

    receive_task = asyncio.create_task(receive_audio())
    forward_task = asyncio.create_task(forward_transcripts())

    done, pending = await asyncio.wait(
        [receive_task, forward_task],
        return_when=asyncio.FIRST_COMPLETED,
    )

    for task in pending:
        task.cancel()

    manager.disconnect(session_id)

import { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ControlPanel } from "@/components/ControlPanel";
import { TranscriptDisplay } from "@/components/TranscriptDisplay";
import { SessionPanel } from "@/components/SessionPanel";
import { buildWsUrl, startSession, stopSession } from "@/lib/api";
import { AudioRecorder, type AudioSource } from "@/lib/audioRecorder";
import type { Status } from "@/components/StatusIndicator";
import type { TranscriptEntry, TranscriptMessage } from "@/types";

let entryIdCounter = 0;
function nextId() {
  return `entry-${++entryIdCounter}`;
}

export default function App() {
  const [status, setStatus] = useState<Status>("idle");
  const [audioSource, setAudioSource] = useState<AudioSource>("mic");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);
  const [interimText, setInterimText] = useState("");
  const [interimSpeaker, setInterimSpeaker] = useState<number | null>(null);
  const [transcriptCount, setTranscriptCount] = useState(0);
  const [wsStatus, setWsStatus] = useState<"disconnected" | "connected" | "connecting">(
    "disconnected"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const recorderRef = useRef<AudioRecorder | null>(null);

  // ------------------------------------------------------------------ //
  //  WebSocket message handler                                           //
  // ------------------------------------------------------------------ //
  const handleWsMessage = useCallback((event: MessageEvent<string>) => {
    const msg = JSON.parse(event.data) as TranscriptMessage;

    if (msg.type === "transcript" && msg.transcript) {
      if (msg.is_final) {
        setInterimText("");
        setInterimSpeaker(null);
        setEntries((prev) => [
          ...prev,
          {
            id: nextId(),
            speaker: msg.speaker ?? null,
            channelIndex: msg.channel_index ?? 0,
            text: msg.transcript!,
            isFinal: true,
            timestamp: Date.now(),
            confidence: msg.confidence,
          },
        ]);
        setTranscriptCount((n) => n + 1);
      } else {
        setInterimText(msg.transcript);
        setInterimSpeaker(msg.speaker ?? null);
      }
    } else if (msg.type === "error") {
      setErrorMsg(msg.message ?? "Unknown error");
    } else if (msg.type === "stop") {
      setStatus("idle");
      setWsStatus("disconnected");
    }
  }, []);

  // ------------------------------------------------------------------ //
  //  Start recording                                                     //
  // ------------------------------------------------------------------ //
  const handleStart = useCallback(async () => {
    setErrorMsg(null);
    setStatus("connecting");

    try {
      // 1. Call REST API to create session
      const session = await startSession();
      setSessionId(session.session_id);

      // 2. Open WebSocket
      const ws = new WebSocket(buildWsUrl(session.session_id));
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;
      setWsStatus("connecting");

      ws.onopen = () => {
        setWsStatus("connected");
        setStatus("recording");
      };
      ws.onmessage = handleWsMessage;
      ws.onerror = () => {
        setErrorMsg("WebSocket connection error");
        setStatus("error");
        setWsStatus("disconnected");
      };
      ws.onclose = () => {
        setWsStatus("disconnected");
        setStatus((prev) => (prev === "recording" ? "idle" : prev));
      };

      // 3. Wait for WS to open
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("WebSocket timeout")), 8000);
        ws.addEventListener("open", () => { clearTimeout(timeout); resolve(); });
        ws.addEventListener("error", () => { clearTimeout(timeout); reject(new Error("WS failed")); });
      });

      // 4. Start audio capture with selected source
      const recorder = new AudioRecorder();
      recorderRef.current = recorder;

      await recorder.start(audioSource, (buffer) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(buffer);
        }
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setErrorMsg(message);
      setStatus("error");
      setWsStatus("disconnected");
    }
  }, [handleWsMessage, audioSource]);

  // ------------------------------------------------------------------ //
  //  Stop recording                                                      //
  // ------------------------------------------------------------------ //
  const handleStop = useCallback(async () => {
    setStatus("stopping");
    recorderRef.current?.stop();
    recorderRef.current = null;

    if (sessionId) {
      try { await stopSession(sessionId); } catch { /* best-effort */ }
    }

    wsRef.current?.close();
    wsRef.current = null;

    setInterimText("");
    setInterimSpeaker(null);
    setStatus("idle");
    setWsStatus("disconnected");
  }, [sessionId]);

  const handleClear = useCallback(() => {
    setEntries([]);
    setInterimText("");
    setInterimSpeaker(null);
    setTranscriptCount(0);
    setErrorMsg(null);
  }, []);

  useEffect(() => {
    return () => {
      recorderRef.current?.stop();
      wsRef.current?.close();
    };
  }, []);

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">DeepGram Transcription</h1>
          <p className="text-muted-foreground mt-1">
            Real-time speech-to-text with speaker diarization — Desktop
          </p>
        </div>

        {/* Error banner */}
        {errorMsg && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_240px]">
          {/* Main transcript card */}
          <Card>
            <CardHeader>
              <CardTitle>Live Transcript</CardTitle>
              <CardDescription>
                Choose your audio source, then click Start Recording. Speaker labels are
                automatically detected by Deepgram.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ControlPanel
                status={status}
                audioSource={audioSource}
                onAudioSourceChange={setAudioSource}
                onStart={handleStart}
                onStop={handleStop}
                onClear={handleClear}
              />
              <TranscriptDisplay
                entries={entries}
                interimText={interimText}
                interimSpeaker={interimSpeaker}
              />
            </CardContent>
          </Card>

          {/* Sidebar */}
          <div className="space-y-4">
            <SessionPanel
              sessionId={sessionId}
              transcriptCount={transcriptCount}
              wsStatus={wsStatus}
            />

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                  API Flow
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-1.5 text-xs text-muted-foreground list-none">
                  <li className="flex gap-2">
                    <span className="font-mono text-primary">POST</span>
                    <span>/transcription/start</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono text-emerald-600">WS</span>
                    <span>/ws/&#123;id&#125;</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono text-primary">POST</span>
                    <span>/transcription/stop/&#123;id&#125;</span>
                  </li>
                </ol>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

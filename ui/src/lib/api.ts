import type { SessionResponse } from "@/types";

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8002/api/v1";
export const WS_BASE = import.meta.env.VITE_WS_URL ?? "ws://localhost:8002/api/v1";

export async function startSession(): Promise<SessionResponse> {
  const res = await fetch(`${API_BASE}/transcription/start`, { method: "POST" });
  if (!res.ok) throw new Error(`Failed to start session: ${res.statusText}`);
  return res.json() as Promise<SessionResponse>;
}

export async function stopSession(sessionId: string): Promise<SessionResponse> {
  const res = await fetch(`${API_BASE}/transcription/stop/${sessionId}`, { method: "POST" });
  if (!res.ok) throw new Error(`Failed to stop session: ${res.statusText}`);
  return res.json() as Promise<SessionResponse>;
}

export async function getSessionInfo(sessionId: string) {
  const res = await fetch(`${API_BASE}/transcription/sessions/${sessionId}`);
  if (!res.ok) throw new Error(`Failed to get session: ${res.statusText}`);
  return res.json();
}

export function buildWsUrl(sessionId: string, channels = 1): string {
  const params = channels > 1 ? `?channels=${channels}` : "";
  return `${WS_BASE}/ws/${sessionId}${params}`;
}

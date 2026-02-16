export type SessionStatus = "created" | "active" | "stopped";

export interface SessionResponse {
  session_id: string;
  status: SessionStatus;
  message: string;
}

export interface WordResult {
  word: string;
  start: number;
  end: number;
  confidence: number;
  speaker: number | null;
  punctuated_word: string | null;
}

export interface TranscriptMessage {
  type: "transcript" | "error" | "status" | "stop" | "utterance_end";
  session_id: string;
  is_final?: boolean;
  transcript?: string;
  speaker?: number | null;
  channel_index?: number;
  words?: WordResult[];
  confidence?: number;
  start?: number;
  duration?: number;
  message?: string;
}

export interface TranscriptEntry {
  id: string;
  speaker: number | null;
  channelIndex: number;
  text: string;
  isFinal: boolean;
  timestamp: number;
  confidence?: number;
}

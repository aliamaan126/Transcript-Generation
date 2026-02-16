from pydantic import BaseModel
from typing import Optional, List
from enum import Enum


class SessionStatus(str, Enum):
    CREATED = "created"
    ACTIVE = "active"
    STOPPED = "stopped"


class StartSessionResponse(BaseModel):
    session_id: str
    status: SessionStatus
    message: str


class StopSessionResponse(BaseModel):
    session_id: str
    status: SessionStatus
    message: str


class SessionInfoResponse(BaseModel):
    session_id: str
    status: SessionStatus
    transcript_count: int


class WordResult(BaseModel):
    word: str
    start: float
    end: float
    confidence: float
    speaker: Optional[int] = None
    punctuated_word: Optional[str] = None


class TranscriptMessage(BaseModel):
    type: str  # "transcript" | "error" | "status" | "stop"
    session_id: str
    is_final: Optional[bool] = None
    transcript: Optional[str] = None
    speaker: Optional[int] = None
    # channel_index: 0 = mic ("You"), 1 = system/loopback ("Remote speakers")
    # Only meaningful when the session was started with channels=2.
    channel_index: int = 0
    words: Optional[List[WordResult]] = None
    confidence: Optional[float] = None
    start: Optional[float] = None
    duration: Optional[float] = None
    message: Optional[str] = None

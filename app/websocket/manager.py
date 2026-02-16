from typing import Dict
from fastapi import WebSocket


class ConnectionManager:
    """Tracks active WebSocket connections keyed by session_id."""

    def __init__(self) -> None:
        self._connections: Dict[str, WebSocket] = {}

    async def connect(self, session_id: str, websocket: WebSocket) -> None:
        self._connections[session_id] = websocket

    def disconnect(self, session_id: str) -> None:
        self._connections.pop(session_id, None)

    def get(self, session_id: str) -> WebSocket | None:
        return self._connections.get(session_id)

    @property
    def active_count(self) -> int:
        return len(self._connections)


manager = ConnectionManager()

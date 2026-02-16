from fastapi import APIRouter
from app.services.transcription_service import transcription_service
from app.websocket.manager import manager

router = APIRouter()


@router.get("/health")
async def health_check():
    return {
        "status": "ok",
        "active_ws_connections": manager.active_count,
        "sessions": transcription_service.list_sessions(),
    }

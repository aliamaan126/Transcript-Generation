from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    DEEPGRAM_API_KEY: str
    APP_NAME: str = "DeepGram Transcription API"
    DEBUG: bool = False
    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://localhost:3000"]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()

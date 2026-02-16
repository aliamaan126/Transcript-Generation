# DeepGram Real-Time Transcription

Real-time speech-to-text with **speaker diarization** via Deepgram Nova-2.
Monorepo: FastAPI backend + React/shadcn frontend.

---

## Project Structure

```
V1/
├── app/                          # FastAPI backend
│   ├── main.py                   # App entry point
│   ├── core/config.py            # Pydantic settings (.env)
│   ├── api/v1/routes/
│   │   ├── health.py             # GET /api/v1/health
│   │   └── transcription.py     # REST + WebSocket endpoints
│   ├── models/transcription.py  # Pydantic models
│   ├── services/transcription_service.py  # Deepgram + sessions
│   └── websocket/manager.py     # WS connection tracker
├── ui/                           # React + Vite + shadcn
│   ├── public/audio-processor.worklet.js
│   └── src/
│       ├── lib/api.ts            # REST helpers
│       ├── lib/audioRecorder.ts  # Microphone capture
│       ├── components/           # shadcn + custom components
│       ├── App.tsx
│       └── types.ts
├── requirements.txt
└── .env.example
```

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/v1/health | Health + session list |
| POST | /api/v1/transcription/start | Create session → session_id |
| POST | /api/v1/transcription/stop/{id} | Stop session |
| GET | /api/v1/transcription/sessions/{id} | Session info |
| WS | /api/v1/ws/{session_id} | Audio in → transcripts out |

---

## Setup

### Backend

```bash
cp .env.example .env          # add DEEPGRAM_API_KEY
python -m venv .venv
source .venv/Scripts/activate # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8002
```

### Frontend

```bash
cd ui
cp .env.example .env
npm install
npm run dev   # http://localhost:5173
```

---

## Flow

1. Click **Start Recording** → `POST /transcription/start` → `session_id`
2. Browser opens `WS /ws/{session_id}`
3. Mic audio (16 kHz PCM Int16) streams to backend → Deepgram
4. Transcripts + speaker labels stream back in real-time
5. Click **Stop Recording** → `POST /transcription/stop/{id}`

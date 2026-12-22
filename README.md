# NammaFix v2 — Smart Civic Issue Reporting System

Premium React + Vite frontend, FastAPI + SQLite backend. Deployment later.

## Run on Windows (exact steps)

### 1. Backend (Terminal 1)
```
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
Backend: http://127.0.0.1:8000  | API docs: http://127.0.0.1:8000/docs

### 2. Frontend (Terminal 2)
```
cd frontend
npm install
npm run dev
```
Open: http://localhost:5173

Keep both terminals open. Demo complaints NF-DEMO01 to NF-DEMO06 are seeded automatically.
Try tracking NF-DEMO01. Admin Dashboard is in the top navigation (no login in this local version).

## Features
Citizen report with photo/GPS/map pin, auto-classification, department assignment,
priority scoring, duplicate merging within 50m, tracking ID + timeline, feedback,
admin dashboard, analytics, live map, priority queue, hotspots, proof-of-fix.

## Structure
- `frontend/` React + Vite + Leaflet
- `backend/` FastAPI + SQLite (`nammafix.db` created automatically, photos in `backend/uploads/`)

API base can be changed with `VITE_API_URL` in `frontend/.env` (default http://127.0.0.1:8000).

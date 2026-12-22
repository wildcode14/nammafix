import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_root():
    r = client.get("/")
    assert r.status_code == 200
    assert r.json()["app"] == "NammaFix API"


def test_analytics():
    r = client.get("/api/analytics")
    assert r.status_code == 200
    data = r.json()
    assert "total" in data
    assert data["total"] >= 6  # seeded demo complaints


def test_create_and_track_complaint():
    r = client.post(
        "/api/complaints",
        data={
            "title": "Garbage dumped near park gate test",
            "description": "Garbage waste dumped, bad smell",
            "lat": 12.3200,
            "lng": 76.6400,
            "address": "Test Area, Mysuru",
        },
    )
    assert r.status_code == 200
    cid = r.json()["id"]
    assert cid.startswith("NF-")

    t = client.get(f"/api/complaints/{cid}")
    assert t.status_code == 200
    assert t.json()["id"] == cid
    assert t.json()["status"] == "Open"

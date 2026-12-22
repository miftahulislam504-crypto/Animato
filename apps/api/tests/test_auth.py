from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import create_app


def test_token_guards_the_api(monkeypatch, tmp_path):
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "t.sqlite3"))
    get_settings.cache_clear()
    monkeypatch.setenv("API_TOKEN", "secret")
    with TestClient(create_app()) as client:
        _check(client)
    get_settings.cache_clear()


def _check(client):
    good = {"Authorization": "Bearer secret"}
    assert client.get("/api/projects").status_code == 401
    assert client.get("/api/projects", headers={"Authorization": "Bearer no"}).status_code == 401
    key = client.get("/api/auth/media-key", headers=good).json()["key"]
    assert client.get(f"/api/auth/media-key?key={key}").status_code == 401
    assert client.get(f"/api/projects/x/subtitles.srt?key={key}").status_code != 401
    assert client.delete(f"/api/projects/x?key={key}").status_code == 401
    preflight = {"Origin": "http://localhost:3000", "Access-Control-Request-Method": "DELETE"}
    assert client.options("/api/projects/x", headers=preflight).status_code == 200

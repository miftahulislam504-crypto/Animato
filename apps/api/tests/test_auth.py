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
    # The page must be able to read the 401, or it cannot ask for the token.
    refused = client.get("/api/auth/media-key", headers={"Origin": "http://localhost:3000"})
    assert refused.status_code == 401
    assert refused.headers["access-control-allow-origin"] == "http://localhost:3000"
    # A GitHub runner has no token: its callback reaches the route, which checks its own signature.
    callback = client.post("/api/render-callbacks/github", content=b"{}")
    assert callback.json()["detail"] != "A valid API token is required."

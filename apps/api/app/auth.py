"""A temporary shared token (plan step A0). Real accounts come in A7."""
import hashlib
import hmac

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.render_engine.github_runner import CALLBACK_PATH


def _same(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode(), b.encode())


def install_auth(app: FastAPI, token: str) -> None:
    # <img>, <video> and download links cannot send headers. They carry this key, which only allows reading.
    key = hmac.new(token.encode(), b"read", hashlib.sha256).hexdigest() if token else ""

    @app.get("/api/auth/media-key")
    def media_key() -> dict:
        return {"key": key}

    if not token:
        return

    @app.middleware("http")
    async def require_token(request: Request, call_next):
        ok = request.method == "OPTIONS" or _same(request.headers.get("authorization", ""), f"Bearer {token}")
        # A GitHub runner does not have the token. Its callback is signed, and the route checks the signature.
        ok = ok or (request.method == "POST" and request.url.path == CALLBACK_PATH)
        if not ok and request.method in ("GET", "HEAD") and request.url.path != "/api/auth/media-key":
            ok = _same(request.query_params.get("key", ""), key)
        if not ok:
            return JSONResponse({"detail": "A valid API token is required."}, status_code=401)
        return await call_next(request)

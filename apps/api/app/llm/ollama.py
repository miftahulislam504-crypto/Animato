"""Ollama adapter. Local inference only; uses the standard library for HTTP."""
import http.client
import json
import logging
import math
import socket
import time
import urllib.error
import urllib.request
from typing import Callable, Optional, Sequence

from app.llm.base import (
    LLMCancelledError, LLMCrashError, LLMHealth, LLMResponseError, LLMTimeoutError, LLMUnavailableError,
)

logger = logging.getLogger(__name__)

# What Ollama says when the process that runs the model has died.
_CRASH_MARKERS = (
    "unexpected eof", "error was encountered while running the model", "runner process has terminated",
    "runner has unexpectedly stopped", "runner process no longer running",
)
# After a crash the call is made again, each step lighter than the one before. The answer is checked by the
# story engine in every case, so a looser format cannot let a wrong value through.
_RECOVERY_STEPS = (
    "the settings as configured",
    "a smaller context window",
    "plain JSON mode instead of the schema",
    "no output format constraint",
)


def _error(message: str, detail: str) -> LLMResponseError:
    crashed = any(marker in detail.lower() for marker in _CRASH_MARKERS)
    return (LLMCrashError if crashed else LLMResponseError)(message)


class _Recovery:
    """The step that last worked, shared by every copy of one client, so a job does not crash on each call."""
    step = 0


class OllamaClient:
    """`timeout` is how long Ollama may stay silent (loading the model, or between pieces of the
    answer). `total_timeout` caps the whole answer. The answer is streamed, so a slow model is a
    visible, stoppable wait and not one long silent request.

    Sampling options (update plan v2, 10.7): `repeat_penalty` stops the loop of a small model ("তার মানুষগুলোর প্রতি
    ভাবে" again and again), `num_predict` caps one answer, `keep_alive` keeps the model loaded between the many
    small calls, `stop` ends the answer at a marker. Each is sent only when set, so a client built without them
    asks Ollama exactly what it always did."""

    provider = "ollama"
    cloud = False

    def __init__(self, base_url: str, model: str, timeout: float = 300.0,
                 num_ctx: int = 8192, temperature: float = 0.2, total_timeout: float = 900.0,
                 cancel=None, on_stream: Optional[Callable[[int], None]] = None,
                 repeat_penalty: Optional[float] = None, num_predict: Optional[int] = None,
                 keep_alive: Optional[str] = None, stop: Optional[Sequence[str]] = None,
                 crash_wait: float = 3.0, recovery: Optional[_Recovery] = None):
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.timeout = timeout
        self.num_ctx = num_ctx
        self.temperature = temperature
        self.total_timeout = total_timeout
        self._cancel = cancel
        self._on_stream = on_stream
        self.repeat_penalty = repeat_penalty
        self.num_predict = num_predict
        self.keep_alive = keep_alive
        self.stop = tuple(stop) if stop else None
        self.crash_wait = crash_wait
        self._recovery = recovery or _Recovery()

    def _copy(self, **changes) -> "OllamaClient":
        values = dict(base_url=self.base_url, model=self.model, timeout=self.timeout, num_ctx=self.num_ctx,
                      temperature=self.temperature, total_timeout=self.total_timeout, cancel=self._cancel,
                      on_stream=self._on_stream, repeat_penalty=self.repeat_penalty, num_predict=self.num_predict,
                      keep_alive=self.keep_alive, stop=self.stop, crash_wait=self.crash_wait,
                      recovery=self._recovery)
        values.update(changes)
        return OllamaClient(**values)

    def bind(self, *, cancel=None, on_stream: Optional[Callable[[int], None]] = None) -> "OllamaClient":
        """The same client with a stop signal (a threading.Event) and a progress callback."""
        return self._copy(cancel=cancel, on_stream=on_stream)

    def with_limits(self, *, max_tokens: Optional[int] = None) -> "OllamaClient":
        """The same client that writes at most `max_tokens` tokens per answer."""
        return self._copy(num_predict=max_tokens) if max_tokens else self

    def _request(self, method: str, path: str, payload: Optional[dict] = None,
                 timeout: Optional[float] = None) -> dict:
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        request = urllib.request.Request(
            f"{self.base_url}{path}", data=data, method=method,
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(request, timeout=timeout or self.timeout) as response:
                body = response.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            raise LLMResponseError(f"Ollama returned HTTP {exc.code}: {self._error_text(exc)}") from exc
        except (urllib.error.URLError, OSError) as exc:
            raise LLMUnavailableError(f"Cannot reach Ollama at {self.base_url}: {exc}") from exc
        try:
            return json.loads(body)
        except json.JSONDecodeError as exc:
            raise LLMResponseError("Ollama returned a response that is not valid JSON.") from exc

    @staticmethod
    def _error_text(exc: urllib.error.HTTPError) -> str:
        try:
            body = json.loads(exc.read().decode("utf-8"))
            return str(body.get("error", body))
        except Exception:
            return exc.reason if isinstance(exc.reason, str) else "unknown error"

    def chat_json(self, messages: list, json_schema: Optional[dict] = None) -> str:
        step = self._recovery.step
        while True:
            try:
                answer = self._chat_once(messages, *self._step_settings(step, messages, json_schema))
            except LLMCrashError as exc:
                if step + 1 >= len(_RECOVERY_STEPS):
                    raise
                step += 1
                logger.warning("The Ollama model process crashed (%s). Trying again with %s.", exc,
                               _RECOVERY_STEPS[step])
                self._pause()
            else:
                self._recovery.step = step
                return answer

    def _step_settings(self, step: int, messages: list, json_schema: Optional[dict]) -> tuple:
        """(format, num_ctx) for one recovery step. A format of None sends no constraint."""
        answer_format = json_schema if json_schema and step < 2 else "json"
        if step >= 3:
            answer_format = None
        return answer_format, self.num_ctx if step == 0 else self._fitted_ctx(messages)

    def _fitted_ctx(self, messages: list) -> int:
        """The smallest context that still holds this request and its answer, never above the configured one.
        The token count is a deliberately high guess (Bengali takes far more tokens per letter than English)."""
        text = "".join(str(m.get("content", "")) for m in messages)
        wide = sum(1 for ch in text if ord(ch) > 127)
        needed = (len(text) - wide) / 3 + wide * 1.5 + (self.num_predict or 2000) + 256
        return min(self.num_ctx, max(4096, math.ceil(needed / 1024) * 1024))

    def _pause(self) -> None:
        """Give Ollama a moment to clean up the dead process; a stop request ends the wait."""
        if self._cancel is None:
            time.sleep(self.crash_wait)
        elif self._cancel.wait(self.crash_wait):
            raise LLMCancelledError("The call to Ollama was stopped.")

    def _chat_once(self, messages: list, answer_format, num_ctx: int) -> str:
        payload = {
            "model": self.model,
            "messages": messages,
            "stream": True,
            "options": {"temperature": self.temperature, "num_ctx": num_ctx},
        }
        if answer_format is not None:
            payload["format"] = answer_format
        if self.repeat_penalty:
            payload["options"]["repeat_penalty"] = self.repeat_penalty
        if self.num_predict:
            payload["options"]["num_predict"] = self.num_predict
        if self.stop:
            payload["options"]["stop"] = list(self.stop)
        if self.keep_alive:
            payload["keep_alive"] = self.keep_alive
        request = urllib.request.Request(
            f"{self.base_url}/api/chat", data=json.dumps(payload).encode("utf-8"), method="POST",
            headers={"Content-Type": "application/json"},
        )
        started = time.monotonic()
        try:
            response = urllib.request.urlopen(request, timeout=self.timeout)
        except urllib.error.HTTPError as exc:
            detail = self._error_text(exc)
            raise _error(f"Ollama returned HTTP {exc.code}: {detail}", detail) from exc
        except (urllib.error.URLError, OSError) as exc:
            raise self._connection_error(exc) from exc

        parts: list = []
        size = 0
        try:
            with response:
                for raw in response:
                    if self._cancel is not None and self._cancel.is_set():
                        raise LLMCancelledError("The call to Ollama was stopped.")
                    if time.monotonic() - started > self.total_timeout:
                        raise LLMTimeoutError(
                            f"Ollama was still answering after {self.total_timeout:.0f} s, so the call was stopped.")
                    line = raw.strip()
                    if not line:
                        continue
                    try:
                        chunk = json.loads(line.decode("utf-8"))
                    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                        raise LLMResponseError("Ollama returned a response that is not valid JSON.") from exc
                    if isinstance(chunk, dict) and chunk.get("error"):
                        raise _error(f"Ollama returned an error: {chunk['error']}", str(chunk["error"]))
                    piece = ((chunk.get("message") or {}).get("content")) if isinstance(chunk, dict) else None
                    if isinstance(piece, str):
                        parts.append(piece)
                        size += len(piece)
                        if self._on_stream is not None:
                            self._on_stream(size)
        except (socket.timeout, TimeoutError) as exc:
            raise LLMTimeoutError(
                f"Ollama stopped answering for {self.timeout:.0f} s after {size} characters.") from exc
        except http.client.HTTPException as exc:  # the answer was cut off in the middle
            raise LLMCrashError(f"Ollama's answer was cut off after {size} characters (unexpected EOF).") from exc
        except OSError as exc:
            raise self._connection_error(exc) from exc
        content = "".join(parts)
        if not content:
            raise LLMResponseError("Ollama response has no message content.")
        return content

    def _connection_error(self, exc: Exception) -> LLMUnavailableError:
        reason = getattr(exc, "reason", exc)
        if isinstance(reason, (socket.timeout, TimeoutError)):
            return LLMTimeoutError(
                f"Ollama did not answer within {self.timeout:.0f} s. It may still be loading the model.")
        return LLMUnavailableError(f"Cannot reach Ollama at {self.base_url}: {exc}")

    def health(self) -> LLMHealth:
        try:
            data = self._request("GET", "/api/tags", timeout=min(self.timeout, 5.0))
        except LLMUnavailableError as exc:
            return LLMHealth(reachable=False, model=self.model, model_available=False, detail=str(exc))
        except LLMResponseError as exc:
            return LLMHealth(reachable=True, model=self.model, model_available=False, detail=str(exc))
        names = {m.get("name") for m in data.get("models", []) if isinstance(m, dict)}
        available = self.model in names or f"{self.model}:latest" in names
        detail = "" if available else f"Model '{self.model}' is not installed. Run: ollama pull {self.model}"
        return LLMHealth(reachable=True, model=self.model, model_available=available, detail=detail)

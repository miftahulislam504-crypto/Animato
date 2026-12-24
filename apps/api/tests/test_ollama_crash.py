"""A dead model process ("unexpected EOF") is retried with lighter settings."""
import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from app.llm.base import LLMCrashError, LLMResponseError, with_limits
from app.llm.ollama import OllamaClient

CRASH = "an error was encountered while running the model: unexpected EOF"
SCHEMA = {"type": "object"}
MESSAGES = [{"role": "user", "content": "গল্প"}]


class _Handler(BaseHTTPRequestHandler):
    seen: list = []
    crashes = 0
    error = CRASH
    mid_stream = False

    def log_message(self, *args):
        pass

    def do_POST(self):
        cls = type(self)
        cls.seen.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        failing = len(cls.seen) <= cls.crashes
        self.send_response(500 if failing and not cls.mid_stream else 200)
        self.end_headers()
        body = {"error": cls.error} if failing else {"message": {"content": "{}"}, "done": True}
        self.wfile.write(json.dumps(body).encode() + b"\n")


class CrashRecoveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        _Handler.seen, _Handler.crashes, _Handler.error, _Handler.mid_stream = [], 0, CRASH, False

    def client(self):
        url = f"http://127.0.0.1:{self.server.server_address[1]}"
        return OllamaClient(url, "m", timeout=5, crash_wait=0)

    def test_each_retry_is_lighter(self):
        _Handler.crashes = 3
        self.assertEqual(self.client().chat_json(MESSAGES, SCHEMA), "{}")
        self.assertEqual([p.get("format") for p in _Handler.seen], [SCHEMA, SCHEMA, "json", None])
        self.assertEqual([p["options"]["num_ctx"] for p in _Handler.seen], [8192, 4096, 4096, 4096])

    def test_an_error_in_the_stream_is_retried_too(self):
        _Handler.crashes, _Handler.mid_stream = 1, True
        self.assertEqual(self.client().chat_json(MESSAGES, SCHEMA), "{}")
        self.assertEqual(len(_Handler.seen), 2)

    def test_the_step_that_worked_is_kept_by_copies(self):
        _Handler.crashes = 2
        client = self.client()
        client.chat_json(MESSAGES, SCHEMA)
        with_limits(client, max_tokens=100).chat_json(MESSAGES, SCHEMA)
        self.assertEqual(_Handler.seen[-1]["format"], "json")
        self.assertEqual(len(_Handler.seen), 4)

    def test_it_gives_up_after_the_last_step(self):
        _Handler.crashes = 99
        with self.assertRaises(LLMCrashError):
            self.client().chat_json(MESSAGES, SCHEMA)
        self.assertEqual(len(_Handler.seen), 4)

    def test_other_errors_are_not_retried(self):
        _Handler.crashes, _Handler.error = 99, "model 'm' not found"
        with self.assertRaises(LLMResponseError):
            self.client().chat_json(MESSAGES, SCHEMA)
        self.assertEqual(len(_Handler.seen), 1)


if __name__ == "__main__":
    unittest.main()

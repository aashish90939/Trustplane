import json
import subprocess
import threading
from collections import deque
from queue import Empty, Queue
from typing import Any, Callable, Dict, Iterable, TextIO
from uuid import uuid4


JsonHandler = Callable[[Dict[str, Any]], Dict[str, Any]]


class JsonRpcError(RuntimeError):
    pass


class StdioJsonRpcClient:
    def __init__(self, *, name: str, command: list[str], cwd: str, env: dict[str, str] | None = None):
        self.name = name
        self.command = command
        self.cwd = cwd
        self.env = env
        self._process: subprocess.Popen[str] | None = None
        self._responses: Queue[dict[str, Any]] = Queue()
        self._stderr_tail: deque[str] = deque(maxlen=40)
        self._stderr_thread: threading.Thread | None = None
        self._stdout_thread: threading.Thread | None = None
        self._call_lock = threading.Lock()

    def start(self) -> None:
        if self._process and self._process.poll() is None:
            return

        self._process = subprocess.Popen(
            self.command,
            cwd=self.cwd,
            env=self.env,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            bufsize=1,
        )

        assert self._process.stdout is not None
        assert self._process.stderr is not None
        self._stdout_thread = threading.Thread(target=self._read_stdout, args=(self._process.stdout,), daemon=True)
        self._stderr_thread = threading.Thread(target=self._read_stderr, args=(self._process.stderr,), daemon=True)
        self._stdout_thread.start()
        self._stderr_thread.start()

    def call(self, method: str, params: Dict[str, Any] | None = None, *, timeout: float = 30.0) -> Dict[str, Any]:
        self.start()
        assert self._process is not None
        assert self._process.stdin is not None

        request = {
            "jsonrpc": "2.0",
            "id": uuid4().hex,
            "method": method,
            "params": params or {},
        }

        with self._call_lock:
            try:
                self._process.stdin.write(json.dumps(request) + "\n")
                self._process.stdin.flush()
            except BrokenPipeError as exc:
                raise JsonRpcError(self._dead_process_message("stdin closed")) from exc

            try:
                response = self._responses.get(timeout=timeout)
            except Empty as exc:
                raise JsonRpcError(self._dead_process_message(f"timed out waiting for '{method}'")) from exc

        if response.get("__rpc_eof__"):
            raise JsonRpcError(self._dead_process_message("stdout closed"))
        if response.get("id") != request["id"]:
            raise JsonRpcError(f"{self.name} returned mismatched RPC response id for method '{method}'.")
        if "error" in response:
            error = response["error"] or {}
            message = error.get("message") or "unknown RPC error"
            raise JsonRpcError(f"{self.name} RPC '{method}' failed: {message}")
        result = response.get("result")
        if not isinstance(result, dict):
            raise JsonRpcError(f"{self.name} RPC '{method}' returned a non-object result.")
        return result

    def close(self) -> None:
        if not self._process:
            return
        if self._process.poll() is None:
            try:
                self.call("shutdown", {}, timeout=2.0)
            except Exception:
                self._process.terminate()
                try:
                    self._process.wait(timeout=2.0)
                except subprocess.TimeoutExpired:
                    self._process.kill()
        self._process = None

    def _dead_process_message(self, detail: str) -> str:
        process = self._process
        exit_hint = ""
        if process and process.poll() is not None:
            exit_hint = f" exit={process.returncode}."
        stderr = " ".join(line.strip() for line in self._stderr_tail if line.strip())
        if stderr:
            return f"{self.name} process error: {detail}.{exit_hint} stderr={stderr}"
        return f"{self.name} process error: {detail}.{exit_hint}"

    def _read_stdout(self, stream: TextIO) -> None:
        try:
            for line in stream:
                line = line.strip()
                if not line:
                    continue
                try:
                    payload = json.loads(line)
                except json.JSONDecodeError:
                    self._responses.put({"jsonrpc": "2.0", "id": None, "error": {"message": f"invalid JSON from {self.name}: {line[:240]}"}})
                    continue
                self._responses.put(payload)
        finally:
            self._responses.put({"__rpc_eof__": True})

    def _read_stderr(self, stream: TextIO) -> None:
        for line in stream:
            self._stderr_tail.append(line.rstrip())


def serve_jsonrpc_forever(methods: Dict[str, JsonHandler], *, stdin: TextIO, stdout: TextIO) -> None:
    for raw in stdin:
        raw = raw.strip()
        if not raw:
            continue
        request_id: str | None = None
        try:
            request = json.loads(raw)
            request_id = request.get("id")
            method = request.get("method")
            params = request.get("params") or {}
            if method == "shutdown":
                _write_response(stdout, {"jsonrpc": "2.0", "id": request_id, "result": {"status": "shutting_down"}})
                return
            if method not in methods:
                raise JsonRpcError(f"Unknown RPC method '{method}'.")
            result = methods[method](params)
            _write_response(stdout, {"jsonrpc": "2.0", "id": request_id, "result": result})
        except Exception as exc:
            _write_response(stdout, {"jsonrpc": "2.0", "id": request_id, "error": {"message": str(exc)}})


def _write_response(stdout: TextIO, payload: Dict[str, Any]) -> None:
    stdout.write(json.dumps(payload) + "\n")
    stdout.flush()

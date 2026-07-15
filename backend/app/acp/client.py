from pathlib import Path
import os
import sys
from typing import Any, Dict

from app.ipc import StdioJsonRpcClient

BACKEND_ROOT = str(Path(__file__).resolve().parents[2])


class RemoteAgentClient:
    def __init__(self, worker_name: str):
        self.worker_name = worker_name
        self.transport = "stdio"
        self.rpc = StdioJsonRpcClient(
            name=f"acp:{worker_name}",
            command=[sys.executable, "-m", "app.acp.worker_process", worker_name],
            cwd=BACKEND_ROOT,
            env=os.environ.copy(),
        )

    def execute_task(self, task_name: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        return self.rpc.call("tasks/execute", {"task_name": task_name, "payload": payload})

    def close(self) -> None:
        self.rpc.close()


class ACPWorkerManager:
    def __init__(self):
        self.docs = RemoteAgentClient("docs")
        self.devops = RemoteAgentClient("devops")
        self.security = RemoteAgentClient("security")

    def close(self) -> None:
        self.docs.close()
        self.devops.close()
        self.security.close()

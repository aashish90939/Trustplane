from pathlib import Path
import os
import sys
from typing import Any, Dict, Iterable

from app.ipc import StdioJsonRpcClient
from app.mcp.schemas import ToolDefinition

BACKEND_ROOT = str(Path(__file__).resolve().parents[2])


class RemoteToolClient:
    def __init__(self, server_name: str):
        env = os.environ.copy()
        self.server_name = server_name
        self.transport = "stdio"
        self.rpc = StdioJsonRpcClient(
            name=f"mcp:{server_name}",
            command=[sys.executable, "-m", "app.mcp.server_process", server_name],
            cwd=BACKEND_ROOT,
            env=env,
        )

    def list_tools(self) -> list[ToolDefinition]:
        result = self.rpc.call("tools/list", {})
        tools = result.get("tools") or []
        return [ToolDefinition.model_validate(tool) for tool in tools]

    def call_tool(self, tool_name: str, inputs: Dict[str, Any]) -> Dict[str, Any]:
        return self.rpc.call("tools/call", {"tool_name": tool_name, "inputs": inputs})

    def close(self) -> None:
        self.rpc.close()

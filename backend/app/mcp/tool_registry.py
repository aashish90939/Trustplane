import time
from typing import Any, Callable, Dict, List

from app.mcp.schemas import RiskLevel, ToolDefinition, ToolStatus, ToolTrace
from app.storage.repositories import RunRepository


class RegisteredTool:
    def __init__(
        self,
        definition: ToolDefinition,
        executor: Callable[[Dict[str, Any]], Dict[str, Any]] | None = None,
        *,
        remote_client: Any | None = None,
    ):
        self.definition = definition
        self.executor = executor
        self.remote_client = remote_client


class ToolRegistry:
    def __init__(self, repository: RunRepository):
        self.repository = repository
        self._tools: Dict[str, RegisteredTool] = {}

    def register(self, definition: ToolDefinition, executor: Callable[[Dict[str, Any]], Dict[str, Any]]) -> None:
        self._tools[definition.name] = RegisteredTool(definition, executor)

    def register_remote(self, definition: ToolDefinition, remote_client: Any) -> None:
        self._tools[definition.name] = RegisteredTool(definition, remote_client=remote_client)

    def list_tools(self) -> List[Dict[str, Any]]:
        return [tool.definition.model_dump(mode="json") for tool in self._tools.values()]

    def get_definition(self, tool_name: str) -> ToolDefinition:
        if tool_name not in self._tools:
            raise KeyError(f"Unknown tool: {tool_name}")
        return self._tools[tool_name].definition

    def execute(self, run_id: str, tool_name: str, inputs: Dict[str, Any]) -> Dict[str, Any]:
        if tool_name not in self._tools:
            raise KeyError(f"Unknown tool: {tool_name}")
        registered = self._tools[tool_name]
        trace = ToolTrace(
            run_id=run_id,
            tool_name=tool_name,
            risk_level=registered.definition.risk_level,
            server_name=registered.definition.server_name,
            transport=registered.definition.transport,
            inputs=inputs,
        )
        start = time.perf_counter()
        try:
            if registered.executor is not None:
                output = registered.executor(inputs)
            elif registered.remote_client is not None:
                output = registered.remote_client.call_tool(tool_name, inputs)
            else:  # pragma: no cover - defensive guard
                raise RuntimeError(f"Tool '{tool_name}' has no executor configured.")
            trace.status = ToolStatus.completed
            trace.output = output
            return output
        except Exception as exc:  # pragma: no cover - defensive trace logging
            trace.status = ToolStatus.failed
            trace.error = str(exc)
            raise
        finally:
            trace.duration_ms = int((time.perf_counter() - start) * 1000)
            self.repository.add_tool_trace(run_id, trace.model_dump(mode="json"))

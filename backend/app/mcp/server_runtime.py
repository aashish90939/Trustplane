from typing import Any, Callable, Dict

from app.ipc import serve_jsonrpc_forever
from app.mcp.schemas import ToolDefinition


def serve_tool_server(server_name: str, toolset: list[tuple[ToolDefinition, Callable[[Dict[str, Any]], Dict[str, Any]]]]) -> None:
    tools = {definition.name: (definition, executor) for definition, executor in toolset}

    def list_tools(_: Dict[str, Any]) -> Dict[str, Any]:
        payload = []
        for definition, _executor in tools.values():
            item = definition.model_dump(mode="json")
            item["server_name"] = server_name
            item["transport"] = "stdio"
            payload.append(item)
        return {"server_name": server_name, "transport": "stdio", "tools": payload}

    def call_tool(params: Dict[str, Any]) -> Dict[str, Any]:
        tool_name = params.get("tool_name")
        inputs = params.get("inputs") or {}
        if tool_name not in tools:
            raise KeyError(f"Unknown tool '{tool_name}' on MCP server '{server_name}'.")
        _definition, executor = tools[tool_name]
        return executor(inputs)

    serve_jsonrpc_forever(
        {
            "tools/list": list_tools,
            "tools/call": call_tool,
        },
        stdin=__import__("sys").stdin,
        stdout=__import__("sys").stdout,
    )

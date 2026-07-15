from typing import Iterable

from app.config import Settings
from app.mcp.client import RemoteToolClient
from app.mcp.tool_registry import ToolRegistry
from app.storage.repositories import RunRepository

MCP_SERVER_NAMES = ("rag", "website", "github", "youtrack")


class MCPServerManager:
    def __init__(self, repository: RunRepository, settings: Settings):
        self.repository = repository
        self.settings = settings
        self.registry = ToolRegistry(repository)
        self.clients: dict[str, RemoteToolClient] = {}

        for server_name in MCP_SERVER_NAMES:
            client = RemoteToolClient(server_name)
            self.clients[server_name] = client
            for definition in client.list_tools():
                definition.server_name = definition.server_name or server_name
                definition.transport = definition.transport or client.transport
                self.registry.register_remote(definition, client)

    def close(self) -> None:
        for client in self.clients.values():
            client.close()

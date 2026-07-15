from app.acp.message_bus import ACPMessageBus
from app.mcp.tool_registry import ToolRegistry
from app.storage.repositories import RunRepository


class BaseAgent:
    name: str = "base-agent"

    def __init__(self, repository: RunRepository, message_bus: ACPMessageBus, tools: ToolRegistry):
        self.repository = repository
        self.message_bus = message_bus
        self.tools = tools

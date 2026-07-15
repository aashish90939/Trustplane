from app.acp.schemas import ACPMessage
from app.storage.repositories import RunRepository


class ACPMessageBus:
    """Small durable ACP-style message bus backed by the run repository."""

    def __init__(self, repository: RunRepository):
        self.repository = repository

    def publish(self, message: ACPMessage) -> ACPMessage:
        self.repository.add_acp_message(message.run_id, message.model_dump())
        return message

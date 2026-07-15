from datetime import datetime, timezone
from typing import Any, Dict, Literal, Optional
from uuid import uuid4

from pydantic import BaseModel, Field

MessageType = Literal["task", "result", "event"]
MessageStatus = Literal["pending", "running", "completed", "failed"]


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:12]}"


class ACPMessage(BaseModel):
    id: str = Field(default_factory=lambda: new_id("msg"))
    run_id: str
    from_agent: str
    to_agent: str
    message_type: MessageType
    task_type: Optional[str] = None
    result_type: Optional[str] = None
    status: MessageStatus = "pending"
    payload: Dict[str, Any] = Field(default_factory=dict)
    created_at: str = Field(default_factory=utc_now)

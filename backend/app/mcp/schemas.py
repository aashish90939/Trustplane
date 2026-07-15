from datetime import datetime, timezone
from enum import Enum
from typing import Any, Callable, Dict, Optional
from uuid import uuid4

from pydantic import BaseModel, Field


class RiskLevel(str, Enum):
    safe_read = "safe_read"
    sensitive_read = "sensitive_read"
    draft_write = "draft_write"
    write_action = "write_action"
    high_risk = "high_risk"


class ToolStatus(str, Enum):
    planned = "planned"
    running = "running"
    completed = "completed"
    failed = "failed"
    pending_approval = "pending_approval"
    rejected = "rejected"


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:12]}"


class ToolDefinition(BaseModel):
    name: str
    description: str
    risk_level: RiskLevel
    requires_approval: bool = False
    server_name: str | None = None
    transport: str | None = None
    input_schema: Dict[str, Any] = Field(default_factory=dict)
    output_schema: Dict[str, Any] = Field(default_factory=dict)


class ToolTrace(BaseModel):
    id: str = Field(default_factory=lambda: new_id("tool"))
    run_id: str
    tool_name: str
    risk_level: RiskLevel
    server_name: str | None = None
    transport: str | None = None
    status: ToolStatus = ToolStatus.running
    inputs: Dict[str, Any] = Field(default_factory=dict)
    output: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
    duration_ms: int = 0
    created_at: str = Field(default_factory=utc_now)


ToolExecutor = Callable[[Dict[str, Any]], Dict[str, Any]]

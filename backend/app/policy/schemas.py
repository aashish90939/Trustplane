from typing import Literal

from pydantic import BaseModel

Decision = Literal["allowed", "allowed_logged", "requires_approval", "blocked"]


class PolicyDecision(BaseModel):
    action_id: str
    tool_name: str
    risk_level: str
    decision: Decision
    reason: str
    required_approval: bool

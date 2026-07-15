from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class EventRecord(BaseModel):
    id: str
    run_id: str
    type: str
    title: str
    detail: str
    data: Dict[str, Any] = Field(default_factory=dict)
    created_at: str


class EvidenceRecord(BaseModel):
    id: str
    run_id: str
    chunk_id: str
    source_file: str
    title: str
    category: str
    snippet: str
    score: float
    created_at: str


class ActionRecord(BaseModel):
    id: str
    run_id: str
    tool_name: str
    status: str
    payload: Dict[str, Any]
    result: Optional[Dict[str, Any]] = None
    policy_decision: Dict[str, Any]
    created_at: str
    updated_at: str


class RunState(BaseModel):
    run_id: str
    status: str
    user_request: str
    answer: str
    final_issue_url: Optional[str] = None
    events: List[Dict[str, Any]] = Field(default_factory=list)
    acp_messages: List[Dict[str, Any]] = Field(default_factory=list)
    evidence: List[Dict[str, Any]] = Field(default_factory=list)
    tool_traces: List[Dict[str, Any]] = Field(default_factory=list)
    policy_decisions: List[Dict[str, Any]] = Field(default_factory=list)
    pending_actions: List[Dict[str, Any]] = Field(default_factory=list)
    actions: List[Dict[str, Any]] = Field(default_factory=list)

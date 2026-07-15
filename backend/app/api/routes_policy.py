from fastapi import APIRouter, Depends

from app.dependencies import get_runtime
from app.policy.rules import POLICY_RULES
from app.core.orchestrator import TrustPlaneRuntime

router = APIRouter()


@router.get("/policy/rules")
def list_policy_rules():
    return POLICY_RULES


@router.get("/tools")
def list_tools(runtime: TrustPlaneRuntime = Depends(get_runtime)):
    return {"tools": runtime.tools.list_tools()}

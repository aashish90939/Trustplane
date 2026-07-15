from fastapi import APIRouter, Depends, HTTPException

from app.core.orchestrator import TrustPlaneRuntime
from app.dependencies import get_repository, get_runtime
from app.storage.repositories import RunRepository

router = APIRouter()


@router.get("/actions/inbox")
def list_action_inbox(
    status: str = "all",
    limit: int = 50,
    repository: RunRepository = Depends(get_repository),
):
    normalized = status.lower()
    if normalized not in {"all", "pending_approval", "executed", "rejected", "cancelled"}:
        raise HTTPException(status_code=400, detail="Unsupported action status filter")
    return repository.list_action_inbox(
        status=None if normalized == "all" else normalized,
        limit=max(1, min(limit, 100)),
    )


@router.post("/actions/{action_id}/approve")
def approve_action(action_id: str, runtime: TrustPlaneRuntime = Depends(get_runtime)):
    try:
        return runtime.approve_action(action_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.post("/actions/{action_id}/reject")
def reject_action(action_id: str, runtime: TrustPlaneRuntime = Depends(get_runtime)):
    try:
        return runtime.reject_action(action_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

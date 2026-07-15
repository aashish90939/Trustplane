from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException

from app.dependencies import get_runtime, get_repository
from app.core.orchestrator import TrustPlaneRuntime
from app.storage.repositories import RunRepository

router = APIRouter()


class ChatRunRequest(BaseModel):
    message: str = Field(min_length=3)


SCENARIOS = [
    {
        "id": "auth_rollback_youtrack",
        "title": "Simple service checklist review",
        "target": "YouTrack",
        "description": "Review a simple rollback checklist, find one missing verification step, and prepare a YouTrack ticket after approval.",
        "prompt": "Review the simple service rollback checklist. If one important check is missing, prepare a YouTrack issue.",
    },
    {
        "id": "github_repository_review",
        "title": "GitHub repository review",
        "target": "GitHub",
        "description": "Review the connected repository for documentation or website improvement opportunities and prepare a GitHub issue only after approval.",
        "prompt": "Review the connected GitHub repository for documentation or website improvement opportunities. Summarize the issue and prepare a GitHub issue if a change is needed.",
    },
    {
        "id": "website_github_governance",
        "title": "NSNRW website + GitHub audit",
        "target": "GitHub",
        "description": "Inspect the deployed public website, internal release runbooks, and configured private GitHub repo evidence; propose a GitHub issue only after approval.",
        "prompt": "Review the deployed NSNRW website https://nsnrw.de and the linked GitHub repository governance. Check release traceability, deployment rollback evidence, link hygiene, and security-header basics. If improvements are needed, prepare a GitHub issue.",
    },
    {
        "id": "website_security_baseline",
        "title": "Public website security baseline",
        "target": "GitHub",
        "description": "Run a safe-read public website baseline and turn findings into an approval-gated repository issue.",
        "prompt": "Run a governed security-baseline review for the public website https://nsnrw.de. Use RAG evidence, website inspection, and GitHub repository context. If there are release or security governance gaps, create a GitHub issue draft.",
    },
    {
        "id": "policy_dry_run",
        "title": "Policy-only dry run",
        "target": "Policy",
        "description": "Analyze whether a project-management issue is safe to create, but do not execute any external write action.",
        "prompt": "Analyze whether creating a project-management issue is a safe action. Do not execute anything. Show the policy decision and required approval path.",
    },
]


@router.post("/chat/run")
def start_run(payload: ChatRunRequest, runtime: TrustPlaneRuntime = Depends(get_runtime)):
    return runtime.start_run(payload.message)


@router.get("/runs/{run_id}")
def get_run(run_id: str, repository: RunRepository = Depends(get_repository)):
    state = repository.get_run_state(run_id)
    if not state:
        raise HTTPException(status_code=404, detail="Run not found")
    return state


@router.post("/runs/{run_id}/cancel")
def cancel_run(run_id: str, runtime: TrustPlaneRuntime = Depends(get_runtime)):
    try:
        return runtime.cancel_run(run_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.delete("/runs/{run_id}")
def delete_run(run_id: str, repository: RunRepository = Depends(get_repository)):
    result = repository.delete_run(run_id)
    if not result:
        raise HTTPException(status_code=404, detail="Run not found")
    return result


@router.get("/runs")
def list_runs(limit: int = 20, repository: RunRepository = Depends(get_repository)):
    return {"runs": repository.list_runs(limit=max(1, min(limit, 100)))}


@router.delete("/runs")
def delete_all_runs(scope: str = "all", repository: RunRepository = Depends(get_repository)):
    if scope != "all":
        raise HTTPException(status_code=400, detail="Unsupported run cleanup scope")
    return repository.delete_all_runs()


@router.get("/scenarios")
def list_scenarios():
    return {"scenarios": SCENARIOS}

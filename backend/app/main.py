from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes_actions import router as actions_router
from app.api.routes_chat import router as chat_router
from app.api.routes_docs import router as docs_router
from app.api.routes_policy import router as policy_router
from app.config import get_settings
from app.dependencies import get_runtime

settings = get_settings()

app = FastAPI(
    title="TrustPlane API",
    version="0.1.0",
    description="AI Control Plane for policy-controlled enterprise agents",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup() -> None:
    # Keep demo ready on first request/run.
    get_runtime().ensure_docs_ingested()


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "trustplane",
        "mode": settings.trustplane_env,
        "llm_provider": settings.llm_provider,
        "llm_mode": settings.llm_mode,
        "mcp_mode": settings.mcp_mode,
        "acp_mode": settings.acp_mode,
        "youtrack_mode": settings.youtrack_mode,
        "youtrack_project": settings.youtrack_project_id,
        "github_mode": settings.github_mode,
        "github_repo": settings.github_repo or "not_configured",
        "default_website_url": settings.default_website_url,
        "mcp_servers": ["rag", "website", "github", "youtrack"],
        "acp_workers": ["docs", "devops", "security"],
    }


app.include_router(chat_router, prefix="/api", tags=["chat"])
app.include_router(actions_router, prefix="/api", tags=["actions"])
app.include_router(docs_router, prefix="/api", tags=["docs"])
app.include_router(policy_router, prefix="/api", tags=["policy"])

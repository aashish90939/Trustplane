import os
import tempfile
from pathlib import Path

os.environ["LLM_PROVIDER"] = "mock"
os.environ["OPENAI_API_KEY"] = ""
os.environ["YOUTRACK_BASE_URL"] = ""
os.environ["YOUTRACK_TOKEN"] = ""
os.environ["YOUTRACK_PROJECT_ID"] = "DEMO"
os.environ["GITHUB_TOKEN"] = ""
os.environ["GITHUB_REPO"] = "demo/private-website"
os.environ["TRUSTPLANE_DB_PATH"] = str(Path(tempfile.gettempdir()) / "trustplane_test.db")

try:
    Path(os.environ["TRUSTPLANE_DB_PATH"]).unlink()
except FileNotFoundError:
    pass

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import app
from app.mcp.tool_registry import ToolRegistry
from app.mcp.tools import github_tools
from app.mcp.tools.github_tools import normalize_github_repo, register_github_tools
from app.storage.db import Database
from app.storage.repositories import RunRepository


def test_docs_source_and_chunk_endpoints_expose_readable_knowledge_base():
    client = TestClient(app)
    ingest_resp = client.post("/api/docs/ingest")
    assert ingest_resp.status_code == 200

    sources_resp = client.get("/api/docs/sources")
    assert sources_resp.status_code == 200
    sources = sources_resp.json()["sources"]
    assert sources

    source_file = sources[0]["source_file"]
    source_resp = client.get("/api/docs/source", params={"source_file": source_file})
    assert source_resp.status_code == 200
    source_payload = source_resp.json()
    assert source_payload["source_file"] == source_file
    assert source_payload["content"]
    assert source_payload["chunk_count"] >= 1
    assert source_payload["chunks"]

    chunk_id = source_payload["chunks"][0]["chunk_id"]
    chunk_resp = client.get(f"/api/docs/chunk/{chunk_id}")
    assert chunk_resp.status_code == 200
    chunk_payload = chunk_resp.json()
    assert chunk_payload["chunk_id"] == chunk_id
    assert chunk_payload["source_file"] == source_file
    assert chunk_payload["content"]

    ops_resp = client.get("/api/docs/operations")
    assert ops_resp.status_code == 200
    ops_payload = ops_resp.json()
    assert ops_payload["filesystem_mode"] == "local_indexed_filesystem"
    assert ops_payload["source_summary"]["total_sources"] >= 1
    assert ops_payload["sources"]
    assert any(source["sync_status"] in {"indexed", "modified_since_index", "missing"} for source in ops_payload["sources"])


def test_docs_query_expand_returns_heuristic_variants_in_mock_mode():
    client = TestClient(app)

    resp = client.get("/api/docs/query-expand", params={"q": "website github rollback"})
    assert resp.status_code == 200
    payload = resp.json()
    assert payload["mode"] == "heuristic"
    assert payload["query"] == "website github rollback"
    assert len(payload["expanded_queries"]) >= 2
    assert any("repo" in item or "runbook" in item or "issue" in item for item in payload["expanded_queries"])


def test_normalize_github_repo_accepts_owner_repo_and_full_url():
    assert normalize_github_repo("aashish90939/football-admin-dashboard") == "aashish90939/football-admin-dashboard"
    assert normalize_github_repo("https://github.com/aashish90939/football-admin-dashboard") == "aashish90939/football-admin-dashboard"
    assert normalize_github_repo("https://github.com/aashish90939/football-admin-dashboard.git") == "aashish90939/football-admin-dashboard"
    assert normalize_github_repo("github.com/aashish90939/football-admin-dashboard/") == "aashish90939/football-admin-dashboard"


def test_create_github_issue_normalizes_full_repo_url_before_post(monkeypatch):
    captured: dict[str, object] = {}

    class FakeResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {"number": 42, "html_url": "https://github.com/aashish90939/football-admin-dashboard/issues/42", "state": "open"}

    class FakeClient:
        def __init__(self, *args, **kwargs):
            captured["headers"] = kwargs.get("headers")

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, tb):
            return False

        def post(self, url, json):
            captured["url"] = url
            captured["json"] = json
            return FakeResponse()

    monkeypatch.setattr(github_tools.httpx, "Client", FakeClient)

    db_file = Path(tempfile.gettempdir()) / "trustplane_github_tool_test.db"
    try:
        db_file.unlink()
    except FileNotFoundError:
        pass

    settings = Settings(
        GITHUB_TOKEN="token",
        GITHUB_REPO="https://github.com/aashish90939/football-admin-dashboard",
        TRUSTPLANE_DB_PATH=str(db_file),
    )
    repository = RunRepository(Database(settings))
    registry = ToolRegistry(repository)
    register_github_tools(registry, repository, settings)

    result = registry.execute(
        "run_test",
        "create_github_issue",
        {"title": "Test issue", "body": "Body", "labels": ["trustplane"]},
    )

    assert captured["url"] == "https://api.github.com/repos/aashish90939/football-admin-dashboard/issues"
    assert captured["json"] == {"title": "Test issue", "body": "Body", "labels": ["trustplane"]}
    assert result["repo"] == "aashish90939/football-admin-dashboard"
    assert result["issue_id"] == "42"


def test_youtrack_demo_flow_requires_approval_then_executes_mock_issue():
    client = TestClient(app)
    health = client.get("/api/health")
    assert health.status_code == 200
    payload = health.json()
    assert payload["llm_mode"] in {"mock", "real", "misconfigured"}
    assert payload["youtrack_mode"] in {"mock", "real"}
    assert payload["github_mode"] in {"mock", "repo_configured_mock_auth", "real"}

    resp = client.post("/api/chat/run", json={"message": "Review the simple service rollback checklist. If one important check is missing, prepare a YouTrack issue."})
    assert resp.status_code == 200
    state = resp.json()
    assert state["status"] == "waiting_for_approval"
    assert len(state["pending_actions"]) == 1
    assert state["pending_actions"][0]["tool_name"] == "create_youtrack_issue"
    assert "Simple service checklist" in state["answer"]
    assert "dashboard" in state["answer"].lower() or "sign-in" in state["answer"].lower()
    assert any(e["category"] == "incident" for e in state["evidence"])
    assert any(t["tool_name"] == "search_internal_docs" for t in state["tool_traces"])
    assert any(p["decision"] == "requires_approval" for p in state["policy_decisions"])

    action_id = state["pending_actions"][0]["id"]
    approved = client.post(f"/api/actions/{action_id}/approve")
    assert approved.status_code == 200
    final_state = approved.json()
    assert final_state["status"] == "completed"
    assert final_state["final_issue_url"]
    assert any(a["status"] == "executed" for a in final_state["actions"])
    assert any(t["tool_name"] == "create_youtrack_issue" and t["status"] == "completed" for t in final_state["tool_traces"])


def test_github_website_demo_flow_requires_approval_then_executes_mock_issue():
    client = TestClient(app)
    resp = client.post("/api/chat/run", json={"message": "Review the deployed NSNRW website https://nsnrw.de and the linked GitHub repository governance. Check release traceability, deployment rollback evidence, link hygiene, and security-header basics. If improvements are needed, prepare a GitHub issue."})
    assert resp.status_code == 200
    state = resp.json()
    assert state["status"] == "waiting_for_approval"
    assert len(state["pending_actions"]) == 1
    assert state["pending_actions"][0]["tool_name"] == "create_github_issue"
    assert "GitHub" in state["answer"]
    assert any(e["category"] in {"website", "repository", "security"} for e in state["evidence"])
    assert any(t["tool_name"] == "inspect_public_website" for t in state["tool_traces"])
    assert any(t["tool_name"] == "search_github_repository" for t in state["tool_traces"])

    action_id = state["pending_actions"][0]["id"]
    approved = client.post(f"/api/actions/{action_id}/approve")
    assert approved.status_code == 200
    final_state = approved.json()
    assert final_state["status"] == "completed"
    assert final_state["final_issue_url"]
    assert any(t["tool_name"] == "create_github_issue" and t["status"] == "completed" for t in final_state["tool_traces"])


def test_actions_inbox_lists_pending_and_executed_operator_queue():
    client = TestClient(app)

    resp = client.post("/api/chat/run", json={"message": "Review the simple service rollback checklist. If one important check is missing, prepare a YouTrack issue."})
    assert resp.status_code == 200
    state = resp.json()
    action_id = state["pending_actions"][0]["id"]

    pending_resp = client.get("/api/actions/inbox")
    assert pending_resp.status_code == 200
    pending_payload = pending_resp.json()
    assert pending_payload["inbox_mode"] == "operator_approval_queue"
    assert pending_payload["summary"]["pending_approval"] >= 1
    assert any(action["id"] == action_id and action["status"] == "pending_approval" for action in pending_payload["actions"])

    approved = client.post(f"/api/actions/{action_id}/approve")
    assert approved.status_code == 200

    executed_resp = client.get("/api/actions/inbox", params={"status": "executed"})
    assert executed_resp.status_code == 200
    executed_payload = executed_resp.json()
    assert executed_payload["summary"]["executed"] >= 1
    assert any(action["id"] == action_id and action["status"] == "executed" for action in executed_payload["actions"])


def test_cancel_run_closes_pending_actions_without_external_write():
    client = TestClient(app)

    resp = client.post("/api/chat/run", json={"message": "Review the simple service rollback checklist. If one important check is missing, prepare a YouTrack issue."})
    assert resp.status_code == 200
    state = resp.json()
    run_id = state["run_id"]
    action_id = state["pending_actions"][0]["id"]

    cancelled = client.post(f"/api/runs/{run_id}/cancel")
    assert cancelled.status_code == 200
    cancelled_state = cancelled.json()
    assert cancelled_state["status"] == "cancelled"
    assert not cancelled_state["pending_actions"]
    assert any(action["id"] == action_id and action["status"] == "cancelled" for action in cancelled_state["actions"])


def test_delete_run_removes_linked_records_from_api():
    client = TestClient(app)

    resp = client.post("/api/chat/run", json={"message": "Review the simple service rollback checklist. If one important check is missing, prepare a YouTrack issue."})
    assert resp.status_code == 200
    run_id = resp.json()["run_id"]

    deleted = client.delete(f"/api/runs/{run_id}")
    assert deleted.status_code == 200
    payload = deleted.json()
    assert payload["deleted_run_id"] == run_id
    assert payload["deleted_records"]["runs"] == 1
    assert payload["deleted_records"]["actions"] >= 1
    assert payload["deleted_record_count"] >= 2

    missing = client.get(f"/api/runs/{run_id}")
    assert missing.status_code == 404


def test_delete_all_runs_clears_run_history_and_mock_records():
    client = TestClient(app)

    first = client.post("/api/chat/run", json={"message": "Review the simple service rollback checklist. If one important check is missing, prepare a YouTrack issue."}).json()
    client.post(f"/api/actions/{first['pending_actions'][0]['id']}/approve")
    client.post("/api/chat/run", json={"message": "Analyze whether creating a project-management issue is a safe action. Do not execute anything. Show the policy decision and required approval path."})

    deleted = client.delete("/api/runs", params={"scope": "all"})
    assert deleted.status_code == 200
    payload = deleted.json()
    assert payload["deleted_run_count"] >= 2
    assert payload["deleted_records"]["runs"] >= 2
    assert payload["deleted_records"]["mock_issues"] >= 1

    runs_resp = client.get("/api/runs")
    assert runs_resp.status_code == 200
    assert runs_resp.json()["runs"] == []

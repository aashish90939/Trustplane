from typing import Any, Dict, List
from urllib.parse import quote, urlparse

import httpx

from app.config import Settings
from app.mcp.schemas import RiskLevel, ToolDefinition
from app.storage.repositories import RunRepository


def normalize_github_repo(repo: str) -> str:
    raw = (repo or "").strip()
    if not raw:
        return ""

    candidate = raw.removesuffix(".git").strip().strip("/")
    if "://" in candidate:
        parsed = urlparse(candidate)
        if parsed.netloc.lower() not in {"github.com", "www.github.com"}:
            raise ValueError(f"Unsupported GitHub repository host in '{repo}'.")
        parts = [part for part in parsed.path.split("/") if part]
    elif candidate.lower().startswith("github.com/"):
        parts = [part for part in candidate.split("/")[1:] if part]
    else:
        parts = [part for part in candidate.split("/") if part]

    if len(parts) < 2:
        raise ValueError(f"GitHub repository must look like 'owner/repo' or a GitHub URL. Received '{repo}'.")

    owner, name = parts[0].strip(), parts[1].strip().removesuffix(".git")
    if not owner or not name:
        raise ValueError(f"GitHub repository must include both owner and repo name. Received '{repo}'.")
    return f"{owner}/{name}"


def build_github_toolset(repository: RunRepository, settings: Settings) -> list[tuple[ToolDefinition, callable]]:
    def _headers() -> Dict[str, str]:
        headers = {"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"}
        if settings.github_token.strip():
            headers["Authorization"] = f"Bearer {settings.github_token.strip()}"
        return headers

    def search_github_repository(inputs: Dict[str, Any]) -> Dict[str, Any]:
        repo = normalize_github_repo(inputs.get("repo") or settings.github_repo)
        query = (inputs.get("query") or "README deployment rollback website").strip()
        if not repo:
            return {
                "mode": "mock",
                "repo": "not_configured",
                "query": query,
                "results": [],
                "summary": "GITHUB_REPO is not configured. TrustPlane used internal repository runbook evidence instead.",
            }
        if not settings.github_token.strip():
            return {
                "mode": "mock_missing_token",
                "repo": repo,
                "query": query,
                "results": [],
                "summary": "GITHUB_REPO is configured but GITHUB_TOKEN is missing, so private repository search was not executed.",
            }
        url = f"{settings.github_api_base_url.rstrip('/')}/search/code"
        params = {"q": f"{query} repo:{repo}", "per_page": 5}
        with httpx.Client(timeout=12.0, headers=_headers()) as client:
            response = client.get(url, params=params)
            response.raise_for_status()
            data = response.json()
        results: List[Dict[str, Any]] = []
        for item in data.get("items", [])[:5]:
            results.append({
                "name": item.get("name"),
                "path": item.get("path"),
                "html_url": item.get("html_url"),
                "repository": item.get("repository", {}).get("full_name", repo),
                "score": item.get("score"),
            })
        return {"mode": "github", "repo": repo, "query": query, "results": results, "summary": f"Found {len(results)} GitHub code results."}

    def create_github_issue(inputs: Dict[str, Any]) -> Dict[str, Any]:
        repo = normalize_github_repo(inputs.get("repo") or settings.github_repo)
        title = inputs["title"]
        body = inputs["body"]
        labels = inputs.get("labels") or ["trustplane", "governance"]
        if not repo or not settings.github_token.strip():
            issue = repository.create_mock_issue(title=title, body=body, project_id="GH")
            issue["mode"] = "mock_github"
            issue["repo"] = repo or "not_configured"
            issue["url"] = f"https://github.mock.local/{quote(repo or 'not-configured')}/issues/{issue['issue_id']}"
            return issue
        url = f"{settings.github_api_base_url.rstrip('/')}/repos/{repo}/issues"
        payload = {"title": title, "body": body, "labels": labels}
        try:
            with httpx.Client(timeout=15.0, headers=_headers()) as client:
                response = client.post(url, json=payload)
                response.raise_for_status()
                data = response.json()
        except httpx.HTTPStatusError as exc:
            detail = exc.response.text[:300] if exc.response is not None else exc.__class__.__name__
            raise RuntimeError(f"GitHub issue creation failed for '{repo}' ({exc.response.status_code if exc.response is not None else 'unknown status'}): {detail}") from exc
        except httpx.HTTPError as exc:
            raise RuntimeError(f"GitHub issue creation failed for '{repo}': {exc.__class__.__name__}.") from exc
        return {
            "issue_id": str(data.get("number") or data.get("id")),
            "url": data.get("html_url"),
            "mode": "github",
            "repo": repo,
            "raw": {"number": data.get("number"), "state": data.get("state")},
        }

    return [
        (
            ToolDefinition(
                name="search_github_repository",
                description="Search a configured GitHub repository for deployment, rollback, README, or website evidence. Falls back safely when credentials are absent.",
                risk_level=RiskLevel.safe_read,
                requires_approval=False,
                input_schema={"type": "object", "properties": {"repo": {"type": "string"}, "query": {"type": "string"}}},
                output_schema={"type": "object", "properties": {"results": {"type": "array"}, "summary": {"type": "string"}}},
            ),
            search_github_repository,
        ),
        (
            ToolDefinition(
                name="create_github_issue",
                description="Create a GitHub issue in the configured repository, or create a mock issue when credentials are unavailable.",
                risk_level=RiskLevel.write_action,
                requires_approval=True,
                input_schema={
                    "type": "object",
                    "properties": {"repo": {"type": "string"}, "title": {"type": "string"}, "body": {"type": "string"}, "labels": {"type": "array"}},
                    "required": ["title", "body"],
                },
                output_schema={"type": "object", "properties": {"issue_id": {"type": "string"}, "url": {"type": "string"}}},
            ),
            create_github_issue,
        ),
    ]


def register_github_tools(registry, repository: RunRepository, settings: Settings) -> None:
    for definition, executor in build_github_toolset(repository, settings):
        registry.register(definition, executor)

from typing import Any, Dict

import httpx

from app.config import Settings
from app.mcp.schemas import RiskLevel, ToolDefinition
from app.storage.repositories import RunRepository


def build_youtrack_toolset(repository: RunRepository, settings: Settings) -> list[tuple[ToolDefinition, callable]]:
    def resolve_project_id(client: httpx.Client, project_ref: str) -> str:
        if not project_ref.strip():
            raise ValueError("YOUTRACK_PROJECT_ID is required for real YouTrack issue creation.")

        projects_url = settings.youtrack_base_url.rstrip("/") + "/api/admin/projects"
        params = {"fields": "id,shortName,name"}
        headers = {"Authorization": f"Bearer {settings.youtrack_token}", "Accept": "application/json"}
        response = client.get(projects_url, headers=headers, params=params)
        response.raise_for_status()

        desired = project_ref.strip().lower()
        for project in response.json():
            project_id = str(project.get("id", "")).strip()
            short_name = str(project.get("shortName", "")).strip()
            name = str(project.get("name", "")).strip()
            if desired in {project_id.lower(), short_name.lower(), name.lower()}:
                return project_id

        raise ValueError(f"Could not resolve YouTrack project '{project_ref}'.")

    def create_youtrack_issue(inputs: Dict[str, Any]) -> Dict[str, Any]:
        title = inputs["title"]
        body = inputs["body"]
        project_id = inputs.get("project_id") or settings.youtrack_project_id or "DEMO"
        if not settings.youtrack_base_url or not settings.youtrack_token:
            return repository.create_mock_issue(title=title, body=body, project_id=project_id)

        url = settings.youtrack_base_url.rstrip("/") + "/api/issues"
        payload = {
            "project": {"id": project_id},
            "summary": title,
            "description": body,
        }
        headers = {"Authorization": f"Bearer {settings.youtrack_token}", "Accept": "application/json", "Content-Type": "application/json"}
        with httpx.Client(timeout=15.0) as client:
            payload["project"]["id"] = resolve_project_id(client, project_id)
            response = client.post(url, headers=headers, json=payload)
            response.raise_for_status()
            data = response.json()
        readable_id = data.get("idReadable") or data.get("id")
        issue_url = f"{settings.youtrack_base_url.rstrip('/')}/issue/{readable_id}" if readable_id else settings.youtrack_base_url
        return {"issue_id": readable_id, "url": issue_url, "mode": "youtrack", "raw": data}

    return [
        (
            ToolDefinition(
                name="create_youtrack_issue",
                description="Create a YouTrack issue through the configured API, or create a local mock issue if credentials are unavailable.",
                risk_level=RiskLevel.write_action,
                requires_approval=True,
                input_schema={
                    "type": "object",
                    "properties": {"title": {"type": "string"}, "body": {"type": "string"}, "project_id": {"type": "string"}},
                    "required": ["title", "body"],
                },
                output_schema={"type": "object", "properties": {"issue_id": {"type": "string"}, "url": {"type": "string"}}},
            ),
            create_youtrack_issue,
        ),
    ]


def register_youtrack_tools(registry, repository: RunRepository, settings: Settings) -> None:
    for definition, executor in build_youtrack_toolset(repository, settings):
        registry.register(definition, executor)

import sys

from app.agents.devops_agent import DevOpsAgent
from app.agents.docs_agent import DocsAgent
from app.agents.security_agent import SecurityAgent
from app.config import get_settings
from app.core.llm_provider import LLMProvider
from app.mcp.bootstrap import MCPServerManager
from app.policy.engine import PolicyEngine
from app.storage.db import Database
from app.storage.repositories import RunRepository
from app.acp.worker_runtime import serve_worker


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: python -m app.acp.worker_process <docs|devops|security>")

    worker_name = sys.argv[1].strip().lower()
    settings = get_settings()
    repository = RunRepository(Database(settings))

    if worker_name == "docs":
        mcp_manager = MCPServerManager(repository, settings)
        agent = DocsAgent(repository, None, mcp_manager.registry, LLMProvider(settings), settings)
        serve_worker(
            worker_name,
            {
                "analyze_rollback_docs": lambda payload: agent.analyze_rollback_docs(payload["run_id"], payload["request"]),
                "analyze_website_github": lambda payload: agent.analyze_website_github(payload["run_id"], payload["request"]),
            },
        )
        return

    if worker_name == "devops":
        agent = DevOpsAgent(repository, None, None, settings)
        serve_worker(
            worker_name,
            {
                "prepare_youtrack_issue": lambda payload: agent.prepare_youtrack_issue(payload["run_id"], payload["findings"], payload["evidence"]),
                "prepare_github_issue": lambda payload: agent.prepare_github_issue(
                    payload["run_id"],
                    payload["findings"],
                    payload["evidence"],
                    payload["website"],
                    payload["github"],
                ),
            },
        )
        return

    if worker_name == "security":
        agent = SecurityAgent(PolicyEngine())
        serve_worker(
            worker_name,
            {
                "evaluate_tool": lambda payload: agent.evaluate_tool(payload["action_id"], payload["tool_name"], payload["risk_level"]).model_dump(),
            },
        )
        return

    raise SystemExit(f"unknown ACP worker '{worker_name}'")


if __name__ == "__main__":
    main()

import atexit

from app.acp.client import ACPWorkerManager
from app.acp.message_bus import ACPMessageBus
from app.acp.schemas import new_id
from app.agents.orchestrator_agent import OrchestratorAgent
from app.config import Settings
from app.core.llm_provider import LLMProvider
from app.mcp.bootstrap import MCPServerManager
from app.rag.ingest import DocumentIngestor
from app.storage.repositories import RunRepository


class TrustPlaneRuntime:
    def __init__(self, repository: RunRepository, settings: Settings):
        self.repository = repository
        self.settings = settings
        self.message_bus = ACPMessageBus(repository)
        self.llm_provider = LLMProvider(settings)
        self.mcp = MCPServerManager(repository, settings)
        self.tools = self.mcp.registry
        self.acp = ACPWorkerManager()
        self.orchestrator = OrchestratorAgent(
            repository,
            self.message_bus,
            self.tools,
            self.acp.security,
            self.acp.docs,
            self.acp.devops,
            settings,
            self.llm_provider,
        )
        atexit.register(self.close)

    def ensure_docs_ingested(self) -> None:
        if not self.repository.list_doc_chunks():
            DocumentIngestor(self.repository, self.settings.resolved_demo_docs_dir).ingest(reset=True)

    def start_run(self, message: str) -> dict:
        self.ensure_docs_ingested()
        run_id = new_id("run")
        self.repository.create_run(run_id, message)
        return self.orchestrator.run(run_id, message)

    def approve_action(self, action_id: str) -> dict:
        action = self.repository.get_action(action_id)
        if not action:
            raise KeyError(f"Unknown action: {action_id}")
        if action["status"] != "pending_approval":
            return self.repository.get_run_state(action["run_id"])

        self.repository.add_event(action["run_id"], "approval", "User approved action", f"Approved {action['tool_name']}.", {"action_id": action_id})
        result = self.tools.execute(action["run_id"], action["tool_name"], action["payload"])
        self.repository.update_action(action_id, status="executed", result=result)
        self.repository.add_event(
            action["run_id"],
            "tool",
            "Approved write action executed",
            result.get("url", f"{action['tool_name']} executed."),
            {"action_id": action_id, "tool_name": action["tool_name"], "result": result},
        )
        state = self.repository.get_run_state(action["run_id"])
        answer = (state or {}).get("answer", "")
        issue_id = result.get("issue_id", "issue")
        answer += f"\n\nApproved action executed: {issue_id} — {result.get('url', 'no URL returned')}"
        self.repository.update_run(action["run_id"], status="completed", answer=answer, final_issue_url=result.get("url"))
        return self.repository.get_run_state(action["run_id"])

    def reject_action(self, action_id: str) -> dict:
        action = self.repository.get_action(action_id)
        if not action:
            raise KeyError(f"Unknown action: {action_id}")
        self.repository.update_action(action_id, status="rejected", result={"reason": "Rejected by user"})
        self.repository.add_event(action["run_id"], "approval", "User rejected action", f"Rejected {action['tool_name']}.", {"action_id": action_id})
        state = self.repository.get_run_state(action["run_id"])
        answer = (state or {}).get("answer", "") + "\n\nThe proposed write action was rejected. No external issue was created."
        self.repository.update_run(action["run_id"], status="completed", answer=answer)
        return self.repository.get_run_state(action["run_id"])

    def cancel_run(self, run_id: str) -> dict:
        state = self.repository.get_run_state(run_id)
        if not state:
            raise KeyError(f"Unknown run: {run_id}")
        if state["status"] == "cancelled":
            return state
        if state["status"] == "completed" and not state["pending_actions"]:
            return state

        for action in state["pending_actions"]:
            self.repository.update_action(action["id"], status="cancelled", result={"reason": "Run cancelled by user"})

        self.repository.add_event(
            run_id,
            "run",
            "User cancelled run",
            "The run was cancelled before any remaining external write could execute.",
            {"pending_actions_closed": len(state["pending_actions"])},
        )

        suffix = (
            "\n\nThe run was cancelled by the user. Pending write actions were closed and no external issue was created."
            if state["pending_actions"]
            else "\n\nThe run was marked as cancelled by the user."
        )
        self.repository.update_run(run_id, status="cancelled", answer=f"{state['answer']}{suffix}")
        return self.repository.get_run_state(run_id)

    def close(self) -> None:
        self.mcp.close()
        self.acp.close()

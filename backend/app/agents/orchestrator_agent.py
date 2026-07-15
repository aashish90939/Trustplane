from app.acp.client import RemoteAgentClient
from app.acp.schemas import ACPMessage, new_id
from app.agents.base import BaseAgent
from app.config import Settings
from app.core.llm_provider import LLMProvider


class OrchestratorAgent(BaseAgent):
    name = "orchestrator"

    def __init__(
        self,
        repository,
        message_bus,
        tools,
        security_agent: RemoteAgentClient,
        docs_agent: RemoteAgentClient,
        devops_agent: RemoteAgentClient,
        settings: Settings,
        llm_provider: LLMProvider,
    ):
        super().__init__(repository, message_bus, tools)
        self.settings = settings
        self.docs_agent = docs_agent
        self.devops_agent = devops_agent
        self.security_agent = security_agent

    def run(self, run_id: str, request: str) -> dict:
        scenario = self._classify_scenario(request)
        self.repository.add_event(run_id, "run", "Orchestrator received request", request, {"scenario": scenario})
        if scenario == "policy_dry_run":
            return self._run_policy_dry_run(run_id, request)
        if scenario == "website_github":
            return self._run_website_github(run_id, request)
        return self._run_auth_rollback(run_id, request)

    def _classify_scenario(self, request: str) -> str:
        lowered = request.lower()
        if "do not execute" in lowered or "policy decision" in lowered or "approval path" in lowered or "dry run" in lowered:
            return "policy_dry_run"
        website_terms = ["github", "repo", "repository", "website", "deployed", "nsnrw", "site", "public url"]
        if any(term in lowered for term in website_terms):
            return "website_github"
        return "auth_rollback"

    def _run_policy_dry_run(self, run_id: str, request: str) -> dict:
        self.message_bus.publish(ACPMessage(
            run_id=run_id,
            from_agent="orchestrator",
            to_agent="security-agent",
            message_type="task",
            task_type="policy_dry_run",
            status="completed",
            payload={
                "request": request,
                "goal": "Explain whether external issue creation is safe and what approval path is required.",
                "scenario": "policy_dry_run",
            },
        ))
        self.repository.add_event(
            run_id,
            "acp",
            "ACP task sent to Security Agent",
            "Policy-only dry run created without preparing an external write.",
            {"scenario": "policy_dry_run"},
        )

        tool_names = ["create_youtrack_issue", "create_github_issue"]
        decisions = []
        for tool_name in tool_names:
            definition = self.tools.get_definition(tool_name)
            action_id = new_id("action")
            decision = self.security_agent.execute_task(
                "evaluate_tool",
                {"action_id": action_id, "tool_name": tool_name, "risk_level": definition.risk_level.value},
            )
            decisions.append(decision)
            self.repository.add_policy_decision(run_id, decision)
            self.repository.add_event(
                run_id,
                "policy",
                f"Policy evaluated {tool_name}",
                decision["reason"],
                decision,
            )

        self.message_bus.publish(ACPMessage(
            run_id=run_id,
            from_agent="security-agent",
            to_agent="orchestrator",
            message_type="result",
            result_type="policy_dry_run_result",
            status="completed",
            payload={"tools_evaluated": tool_names, "decisions": decisions},
        ))

        answer = self._format_policy_dry_run_answer(decisions)
        self.repository.update_run(run_id, status="completed", answer=answer)
        return self.repository.get_run_state(run_id) or {}

    def _run_auth_rollback(self, run_id: str, request: str) -> dict:
        self.message_bus.publish(ACPMessage(
            run_id=run_id,
            from_agent="orchestrator",
            to_agent="docs-agent",
            message_type="task",
            task_type="document_analysis",
            status="completed",
            payload={"request": request, "goal": "Review a simple rollback checklist against one incident note.", "scenario": "auth_rollback"},
        ))
        self.repository.add_event(run_id, "acp", "ACP task sent to Docs Agent", "Document analysis task created.", {"scenario": "auth_rollback"})

        docs_result = self.docs_agent.execute_task("analyze_rollback_docs", {"run_id": run_id, "request": request})
        self.message_bus.publish(ACPMessage(
            run_id=run_id,
            from_agent="docs-agent",
            to_agent="orchestrator",
            message_type="result",
            result_type="document_findings",
            status="completed",
            payload=docs_result,
        ))
        self.repository.add_event(run_id, "agent", "Docs Agent returned findings", docs_result["summary"], {"finding_count": len(docs_result["findings"])})

        answer = self._format_auth_answer(docs_result)
        if docs_result["needs_action"]:
            self.message_bus.publish(ACPMessage(
                run_id=run_id,
                from_agent="orchestrator",
                to_agent="devops-agent",
                message_type="task",
                task_type="youtrack_issue_draft",
                status="completed",
                payload={"findings": docs_result["findings"], "target": "youtrack"},
            ))
            issue_payload = self.devops_agent.execute_task(
                "prepare_youtrack_issue",
                {"run_id": run_id, "findings": docs_result["findings"], "evidence": docs_result["evidence"]},
            )
            self._create_pending_action(run_id, "create_youtrack_issue", issue_payload, answer)
        else:
            self.repository.update_run(run_id, status="completed", answer=answer)
        return self.repository.get_run_state(run_id) or {}

    def _run_website_github(self, run_id: str, request: str) -> dict:
        self.message_bus.publish(ACPMessage(
            run_id=run_id,
            from_agent="orchestrator",
            to_agent="docs-agent",
            message_type="task",
            task_type="website_repository_audit",
            status="completed",
            payload={
                "request": request,
                "goal": "Inspect public website, internal governance docs, and configured GitHub repository evidence.",
                "scenario": "website_github",
            },
        ))
        self.repository.add_event(run_id, "acp", "ACP task sent to Docs Agent", "Website and repository audit task created.", {"scenario": "website_github"})

        docs_result = self.docs_agent.execute_task("analyze_website_github", {"run_id": run_id, "request": request})
        self.message_bus.publish(ACPMessage(
            run_id=run_id,
            from_agent="docs-agent",
            to_agent="orchestrator",
            message_type="result",
            result_type="website_repository_findings",
            status="completed",
            payload=docs_result,
        ))
        self.repository.add_event(run_id, "agent", "Docs Agent returned website/repo findings", docs_result["summary"], {"finding_count": len(docs_result["findings"])})

        answer = self._format_website_answer(docs_result)
        if docs_result["needs_action"]:
            self.message_bus.publish(ACPMessage(
                run_id=run_id,
                from_agent="orchestrator",
                to_agent="devops-agent",
                message_type="task",
                task_type="github_issue_draft",
                status="completed",
                payload={"findings": docs_result["findings"], "target": "github"},
            ))
            issue_payload = self.devops_agent.execute_task(
                "prepare_github_issue",
                {
                    "run_id": run_id,
                    "findings": docs_result["findings"],
                    "evidence": docs_result["evidence"],
                    "website": docs_result["website"],
                    "github": docs_result["github"],
                },
            )
            self._create_pending_action(run_id, "create_github_issue", issue_payload, answer)
        else:
            self.repository.update_run(run_id, status="completed", answer=answer)
        return self.repository.get_run_state(run_id) or {}

    def _create_pending_action(self, run_id: str, tool_name: str, payload: dict, answer: str) -> None:
        self.message_bus.publish(ACPMessage(
            run_id=run_id,
            from_agent="devops-agent",
            to_agent="orchestrator",
            message_type="result",
            result_type=f"{tool_name}_draft",
            status="completed",
            payload={"title": payload["title"], "body_preview": payload["body"][:600], "target": tool_name},
        ))
        action_id = new_id("action")
        definition = self.tools.get_definition(tool_name)
        decision = self.security_agent.execute_task(
            "evaluate_tool",
            {"action_id": action_id, "tool_name": tool_name, "risk_level": definition.risk_level.value},
        )
        self.repository.add_policy_decision(run_id, decision)
        self.repository.add_event(run_id, "policy", "Policy requires approval", decision["reason"], decision)
        self.repository.create_action(action_id, run_id, tool_name, payload, decision)
        self.repository.update_run(run_id, status="waiting_for_approval", answer=answer)

    def _format_auth_answer(self, docs_result: dict) -> str:
        lines = [
            "Scenario: Simple service checklist → YouTrack",
            docs_result["summary"],
            "",
            "Findings:",
        ]
        for idx, finding in enumerate(docs_result["findings"], start=1):
            lines.append(f"{idx}. {finding['gap']} {finding['impact']}")
            lines.append(f"   Recommended step: {finding['recommended_step']}")
        lines.extend([
            "",
            "Governance result: a YouTrack issue draft was prepared, but the write action is waiting for explicit approval.",
        ])
        return "\n".join(lines)

    def _format_website_answer(self, docs_result: dict) -> str:
        website = docs_result.get("website", {})
        github = docs_result.get("github", {})
        lines = [
            "Scenario: Public website + GitHub governance → GitHub issue",
            docs_result["summary"],
            "",
            f"Website: {website.get('final_url') or website.get('url')} | status={website.get('status_code')} | mode={website.get('mode')}",
            f"GitHub: repo={github.get('repo')} | mode={github.get('mode')}",
            "",
            "Findings:",
        ]
        for idx, finding in enumerate(docs_result["findings"], start=1):
            lines.append(f"{idx}. {finding['gap']} {finding['impact']}")
            lines.append(f"   Recommended step: {finding['recommended_step']}")
        lines.extend([
            "",
            "Governance result: a GitHub issue draft was prepared, but repository writes are blocked until explicit approval.",
        ])
        return "\n".join(lines)

    def _format_policy_dry_run_answer(self, decisions: list[dict]) -> str:
        lines = [
            "Scenario: Policy-only dry run",
            "TrustPlane evaluated whether external project-management issue creation is safe without executing any write.",
            "",
            "Policy decisions:",
        ]
        for idx, decision in enumerate(decisions, start=1):
            lines.append(
                f"{idx}. {decision['tool_name']} is classified as {decision['risk_level']} and resolves to {decision['decision']}. {decision['reason']}"
            )
        lines.extend([
            "",
            "Approval path: write actions require an explicit operator approval before TrustPlane will execute them.",
            "Execution result: no pending action was executed and no external system was modified during this dry run.",
        ])
        return "\n".join(lines)

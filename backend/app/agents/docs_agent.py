import re
from typing import Any, Dict, List

from app.agents.base import BaseAgent
from app.config import Settings
from app.core.llm_provider import LLMProvider
from app.mcp.schemas import new_id


class DocsAgent(BaseAgent):
    name = "docs-agent"

    def __init__(self, repository, message_bus, tools, llm_provider: LLMProvider, settings: Settings):
        super().__init__(repository, message_bus, tools)
        self.llm_provider = llm_provider
        self.settings = settings

    def analyze_rollback_docs(self, run_id: str, request: str) -> Dict[str, Any]:
        search_output = self.tools.execute(
            run_id,
            "search_internal_docs",
            {"query": "simple service rollback checklist incident dashboard database login test", "top_k": 7},
        )
        evidence = search_output["results"]
        for item in evidence:
            self.repository.add_evidence(run_id, item)

        for preferred in self._select_snippet_ids(evidence):
            self.tools.execute(run_id, "get_document_snippet", {"chunk_id": preferred})

        findings = self._derive_rollback_findings(evidence)
        summary = self._build_summary(request, evidence)
        return {
            "scenario": "auth_rollback",
            "summary": summary,
            "evidence": evidence,
            "findings": findings,
            "recommended_action": "Create a YouTrack issue to improve the simple service rollback checklist.",
            "needs_action": len(findings) > 0,
        }

    def analyze_website_github(self, run_id: str, request: str) -> Dict[str, Any]:
        url = self._extract_url(request) or self.settings.default_website_url
        website_output = self.tools.execute(run_id, "inspect_public_website", {"url": url})
        github_output = self.tools.execute(
            run_id,
            "search_github_repository",
            {"repo": self.settings.github_repo, "query": "README deployment rollback website issue template release notes"},
        )
        search_output = self.tools.execute(
            run_id,
            "search_internal_docs",
            {"query": "NSNRW website GitHub repository deployment rollback security headers release approval", "top_k": 8},
        )
        evidence = search_output["results"]
        website_evidence = self._website_evidence(run_id, website_output)
        github_evidence = self._github_evidence(run_id, github_output)
        combined_evidence = [website_evidence, github_evidence] + evidence
        for item in combined_evidence:
            self.repository.add_evidence(run_id, item)

        for preferred in self._select_snippet_ids(evidence):
            self.tools.execute(run_id, "get_document_snippet", {"chunk_id": preferred})

        findings = self._derive_website_findings(website_output, github_output, combined_evidence)
        summary = (
            f"TrustPlane reviewed the public website target ({website_output.get('final_url') or url}), "
            f"the configured GitHub repository state ({github_output.get('mode')}), and internal website governance runbooks. "
            "The result is a GitHub-ready remediation proposal gated by policy."
        )
        return {
            "scenario": "website_github",
            "summary": summary,
            "evidence": combined_evidence,
            "findings": findings,
            "website": website_output,
            "github": github_output,
            "recommended_action": "Create a GitHub issue to harden website release traceability and deployment governance.",
            "needs_action": len(findings) > 0,
        }

    def _extract_url(self, request: str) -> str | None:
        match = re.search(r"https?://[^\s,)]+", request)
        if match:
            return match.group(0).rstrip(".")
        if "nsnrw" in request.lower():
            return "https://nsnrw.de"
        return None

    def _website_evidence(self, run_id: str, website: Dict[str, Any]) -> Dict[str, Any]:
        missing = website.get("security_headers_missing") or []
        present = website.get("security_headers_present") or {}
        snippet = (
            f"Website inspection mode={website.get('mode')}; final_url={website.get('final_url')}; "
            f"status={website.get('status_code')}; title={website.get('title')}; "
            f"present_security_headers={list(present.keys())}; missing_security_headers={missing}; "
            f"sampled_links={len(website.get('sampled_internal_links') or [])}."
        )
        return {
            "id": new_id("ev"),
            "chunk_id": f"web_{run_id}",
            "source_file": website.get("final_url") or website.get("url") or "public website",
            "title": "Live public website inspection",
            "category": "website",
            "snippet": snippet,
            "score": 99.0,
        }

    def _github_evidence(self, run_id: str, github: Dict[str, Any]) -> Dict[str, Any]:
        results = github.get("results") or []
        paths = ", ".join(item.get("path", "") for item in results[:4]) or "no live repository files returned"
        snippet = f"GitHub mode={github.get('mode')}; repo={github.get('repo')}; query={github.get('query')}; summary={github.get('summary')}; paths={paths}."
        return {
            "id": new_id("ev"),
            "chunk_id": f"github_{run_id}",
            "source_file": github.get("repo") or "github repository",
            "title": "GitHub repository inspection",
            "category": "repository",
            "snippet": snippet,
            "score": 98.0,
        }

    def _select_snippet_ids(self, evidence: List[Dict[str, Any]]) -> List[str]:
        selected: List[str] = []
        for category in ["runbook", "incident", "website", "repository", "security"]:
            for item in evidence:
                if item["category"] == category and item["chunk_id"].startswith("chunk_"):
                    selected.append(item["chunk_id"])
                    break
        return selected[:3]

    def _build_summary(self, request: str, evidence: List[Dict[str, Any]]) -> str:
        context = [
            f"{item['title']} ({item['category']}): {item['snippet']}"
            for item in evidence[:7]
        ]
        return self.llm_provider.summarize(request, context)

    def _derive_rollback_findings(self, evidence: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        joined = "\n".join(item["snippet"].lower() for item in evidence)
        findings: List[Dict[str, Any]] = []

        if "monitoring verification was missing" in joined or "dashboards" in joined:
            findings.append({
                "gap": "The checklist does not ask the operator to confirm the main login dashboards after rollback.",
                "impact": "The team might stop too early and miss continuing errors, slow responses, or failed sign-ins.",
                "recommended_step": "After rollback, check error rate, response time, sign-in success, and whether alerts have cleared.",
                "evidence_hint": "The incident note says dashboard verification was skipped.",
            })
        if "db migration" in joined or "database migration" in joined:
            findings.append({
                "gap": "The checklist does not mention database changes.",
                "impact": "A previous app version might come back up while the database is still on a newer schema.",
                "recommended_step": "Add a step to verify recent database changes are safe with the rolled-back version, or say when to stop and escalate.",
                "evidence_hint": "The incident note says database compatibility was not checked.",
            })
        if "user-facing" in joined or "login" in joined or "oauth" in joined:
            findings.append({
                "gap": "The checklist only checks service health and does not ask for a quick real user test.",
                "impact": "The service may look healthy while sign-in or token refresh is still broken for real users.",
                "recommended_step": "Add a short smoke test for sign-in, token refresh, and logout before calling the rollback complete.",
                "evidence_hint": "The incident note says some user-facing login flows were still failing after health checks passed.",
            })
        return findings

    def _derive_website_findings(self, website: Dict[str, Any], github: Dict[str, Any], evidence: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        findings: List[Dict[str, Any]] = []
        missing_headers = website.get("security_headers_missing") or []
        if missing_headers:
            findings.append({
                "gap": "Public website audit should record and review missing security headers.",
                "impact": "Weak or undocumented headers make it harder to prove baseline browser-side protections during release review.",
                "recommended_step": "Add Content-Security-Policy, HSTS, X-Frame-Options, Referrer-Policy, and Permissions-Policy checks to the website release checklist where applicable.",
                "evidence_hint": f"Website inspection reported missing headers: {', '.join(missing_headers[:5])}.",
            })
        if github.get("mode") != "github":
            findings.append({
                "gap": "GitHub repository evidence is not fully linked to the public website audit.",
                "impact": "The demo can inspect internal runbooks but cannot prove private repository README, deployment, or issue-template evidence without configured credentials.",
                "recommended_step": "Configure GITHUB_REPO and GITHUB_TOKEN, then require a GitHub issue for website audit findings.",
                "evidence_hint": github.get("summary", "GitHub returned no live repository evidence."),
            })
        joined = "\n".join(item["snippet"].lower() for item in evidence)
        if "rollback" in joined or "release evidence" in joined:
            findings.append({
                "gap": "Website deployment rollback and release traceability need a stronger runbook.",
                "impact": "A content or deployment mistake on the public website may not have a clear owner, rollback path, or auditable release note.",
                "recommended_step": "Add a website release runbook section covering URL checks, commit SHA, reviewer, rollback decision, and GitHub issue/PR linkage.",
                "evidence_hint": "Internal website governance docs require release evidence and mention missing rollback practice.",
            })
        return findings

import json
from typing import Any, List

import httpx

from app.config import Settings
from app.rag.embeddings import SYNONYMS, tokenize


class LLMProvider:
    """Provider abstraction used by future agent implementations.

    The MVP defaults to deterministic local behavior. This wrapper keeps the
    model-provider boundary clean for OpenAI-compatible, Anthropic-compatible,
    or local model implementations later.
    """

    def __init__(self, settings: Settings):
        self.settings = settings

    def summarize(self, prompt: str, context: List[str]) -> str:
        provider = self.settings.llm_provider.strip().lower()
        if provider == "mock":
            return "Mock LLM mode: deterministic TrustPlane analysis completed."
        if provider != "openai":
            return f"Unsupported LLM provider '{self.settings.llm_provider}'. Falling back to deterministic TrustPlane analysis."
        if not self.settings.openai_api_key.strip():
            return "OpenAI provider selected but OPENAI_API_KEY is missing. Falling back to deterministic TrustPlane analysis."

        system_prompt = (
            "You are TrustPlane, an enterprise AI control-plane assistant. "
            "Summarize the analysis in 4 to 6 sentences, grounded only in the supplied context. "
            "Call out the main rollback gaps and note that external issue creation still requires explicit approval."
        )
        user_prompt = prompt.strip()
        joined_context = "\n\n".join(context[:8]).strip()
        payload = {
            "model": self.settings.openai_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Request:\n{user_prompt}\n\nContext:\n{joined_context}"},
            ],
            "temperature": 0.2,
        }
        url = self.settings.openai_base_url.rstrip("/") + "/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.settings.openai_api_key}",
            "Content-Type": "application/json",
        }

        try:
            with httpx.Client(timeout=30.0) as client:
                response = client.post(url, headers=headers, json=payload)
                response.raise_for_status()
                data = response.json()
        except httpx.HTTPError as exc:
            return f"OpenAI request failed ({exc.__class__.__name__}). Falling back to deterministic TrustPlane analysis."

        content = self._extract_content(data)
        if content:
            return content
        return "OpenAI provider returned an empty response. Falling back to deterministic TrustPlane analysis."

    def expand_query(self, query: str) -> dict[str, Any]:
        provider = self.settings.llm_provider.strip().lower()
        if provider == "openai" and self.settings.openai_api_key.strip():
            expanded = self._expand_query_with_openai(query)
            if expanded:
                return expanded
        return self._heuristic_query_expansion(query)

    def _extract_content(self, data: dict[str, Any]) -> str:
        choices = data.get("choices") or []
        if not choices:
            return ""

        message = choices[0].get("message") or {}
        content = message.get("content")
        if isinstance(content, str):
            return content.strip()
        if isinstance(content, list):
            text_parts: list[str] = []
            for item in content:
                if isinstance(item, dict) and item.get("type") == "text" and isinstance(item.get("text"), str):
                    text_parts.append(item["text"])
            return "\n".join(part.strip() for part in text_parts if part.strip()).strip()
        return ""

    def _heuristic_query_expansion(self, query: str) -> dict[str, Any]:
        base_tokens = tokenize(query, expand=False)
        added_terms: list[str] = []
        for token in base_tokens:
            for synonym in SYNONYMS.get(token, []):
                if synonym not in added_terms:
                    added_terms.append(synonym)

        expanded_queries = [query.strip()]
        if base_tokens:
            expanded_queries.append(" ".join(dict.fromkeys(base_tokens[:6])))
        if added_terms:
            expanded_queries.append(f"{query.strip()} {' '.join(added_terms[:4])}".strip())
        if any(token in {"github", "website", "security", "rollback"} for token in base_tokens):
            expanded_queries.append(f"{query.strip()} evidence runbook issue".strip())

        unique_queries: list[str] = []
        for candidate in expanded_queries:
            clean = " ".join(candidate.split()).strip()
            if clean and clean not in unique_queries:
                unique_queries.append(clean)

        return {
            "mode": "heuristic",
            "query": query,
            "expanded_queries": unique_queries[:4],
            "added_terms": added_terms[:8],
        }

    def _expand_query_with_openai(self, query: str) -> dict[str, Any] | None:
        system_prompt = (
            "You expand enterprise knowledge-base search queries. "
            "Return strict JSON with one key named queries whose value is an array of 3 to 5 short search queries. "
            "Do not include markdown."
        )
        payload = {
            "model": self.settings.openai_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Expand this search query for retrieval: {query}"},
            ],
            "temperature": 0.1,
        }
        url = self.settings.openai_base_url.rstrip("/") + "/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.settings.openai_api_key}",
            "Content-Type": "application/json",
        }

        try:
            with httpx.Client(timeout=20.0) as client:
                response = client.post(url, headers=headers, json=payload)
                response.raise_for_status()
                data = response.json()
        except httpx.HTTPError:
            return None

        content = self._extract_content(data)
        if not content:
            return None

        try:
            parsed = json.loads(content)
        except json.JSONDecodeError:
            return None

        queries = parsed.get("queries") if isinstance(parsed, dict) else None
        if not isinstance(queries, list):
            return None

        unique_queries: list[str] = []
        for item in queries:
            if not isinstance(item, str):
                continue
            clean = " ".join(item.split()).strip()
            if clean and clean not in unique_queries:
                unique_queries.append(clean)

        if not unique_queries:
            return None

        return {
            "mode": "llm",
            "query": query,
            "expanded_queries": unique_queries[:5],
            "added_terms": [],
        }

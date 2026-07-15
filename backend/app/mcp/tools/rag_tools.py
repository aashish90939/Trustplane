from typing import Any, Dict

from app.mcp.schemas import RiskLevel, ToolDefinition
from app.rag.retriever import KeywordRetriever
from app.storage.repositories import RunRepository


def build_rag_toolset(repository: RunRepository) -> list[tuple[ToolDefinition, callable]]:
    retriever = KeywordRetriever(repository)

    def search_internal_docs(inputs: Dict[str, Any]) -> Dict[str, Any]:
        query = inputs.get("query", "")
        top_k = int(inputs.get("top_k", 5))
        category = inputs.get("category")
        results = retriever.search(query=query, top_k=top_k, category=category)
        return {"query": query, "results": results}

    def get_document_snippet(inputs: Dict[str, Any]) -> Dict[str, Any]:
        chunk_id = inputs["chunk_id"]
        chunk = retriever.get_chunk(chunk_id)
        if not chunk:
            return {"chunk_id": chunk_id, "found": False}
        return {"found": True, **chunk}

    return [
        (
            ToolDefinition(
                name="search_internal_docs",
                description="Search internal runbooks, incident notes, and architecture docs.",
                risk_level=RiskLevel.safe_read,
                requires_approval=False,
                input_schema={"type": "object", "properties": {"query": {"type": "string"}, "top_k": {"type": "integer"}}},
                output_schema={"type": "object", "properties": {"results": {"type": "array"}}},
            ),
            search_internal_docs,
        ),
        (
            ToolDefinition(
                name="get_document_snippet",
                description="Retrieve an exact document chunk/snippet by chunk ID.",
                risk_level=RiskLevel.safe_read,
                requires_approval=False,
                input_schema={"type": "object", "properties": {"chunk_id": {"type": "string"}}, "required": ["chunk_id"]},
                output_schema={"type": "object"},
            ),
            get_document_snippet,
        ),
    ]


def register_rag_tools(registry, repository: RunRepository) -> None:
    for definition, executor in build_rag_toolset(repository):
        registry.register(definition, executor)

from typing import Dict, List, Optional

from app.rag.embeddings import bm25_score, tokenize
from app.storage.repositories import RunRepository


class KeywordRetriever:
    """Lightweight local RAG retriever.

    The MVP avoids a heavyweight vector DB so the project remains runnable from a ZIP.
    Retrieval uses BM25-style scoring, query expansion, phrase boosts, and exact snippet citations.
    The abstraction can be swapped later for Chroma, Qdrant, or hosted embeddings without changing tools.
    """

    def __init__(self, repository: RunRepository):
        self.repository = repository

    def search(self, query: str, top_k: int = 5, category: Optional[str] = None) -> List[Dict]:
        query_tokens = tokenize(query, expand=True)
        chunks = [chunk for chunk in self.repository.list_doc_chunks() if not category or chunk["category"] == category]
        corpus_tokens = [chunk["tokens"] for chunk in chunks]
        results: List[Dict] = []
        query_l = query.lower()
        for chunk in chunks:
            score = bm25_score(query_tokens, chunk["tokens"], corpus_tokens)
            content_l = chunk["content"].lower() + " " + chunk["title"].lower() + " " + chunk["source_file"].lower()
            phrase_boosts = {
                "rollback": 0.18,
                "incident": 0.14,
                "monitoring": 0.12,
                "database migration": 0.16,
                "github": 0.14,
                "website": 0.14,
                "nsnrw": 0.20,
                "approval": 0.10,
                "policy": 0.10,
            }
            for phrase, boost in phrase_boosts.items():
                if phrase in query_l and phrase in content_l:
                    score += boost
            if query_l.strip() in content_l:
                score += 0.25
            if score > 0:
                results.append({
                    "chunk_id": chunk["id"],
                    "source_file": chunk["source_file"],
                    "title": chunk["title"],
                    "category": chunk["category"],
                    "snippet": self._snippet(chunk["content"]),
                    "score": round(score, 4),
                })
        return sorted(results, key=lambda r: r["score"], reverse=True)[:top_k]

    def get_chunk(self, chunk_id: str) -> Optional[Dict]:
        chunk = self.repository.get_doc_chunk(chunk_id)
        if not chunk:
            return None
        return {
            "chunk_id": chunk["id"],
            "source_file": chunk["source_file"],
            "title": chunk["title"],
            "category": chunk["category"],
            "snippet": self._snippet(chunk["content"], limit=1800),
            "content": chunk["content"],
            "score": 1.0,
        }

    @staticmethod
    def _snippet(text: str, limit: int = 620) -> str:
        clean = " ".join(line.strip() for line in text.splitlines() if line.strip())
        if len(clean) <= limit:
            return clean
        return clean[: limit - 1].rstrip() + "…"

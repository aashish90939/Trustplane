from pathlib import Path
from typing import Dict, List

from app.rag.chunking import chunk_text
from app.storage.repositories import RunRepository

SUPPORTED_SUFFIXES = {".md", ".txt"}


class DocumentIngestor:
    def __init__(self, repository: RunRepository, docs_dir: str):
        self.repository = repository
        self.docs_dir = Path(docs_dir).resolve()

    def ingest(self, reset: bool = True) -> Dict[str, int]:
        if reset:
            self.repository.clear_doc_chunks()
        chunks = 0
        files = 0
        for path in sorted(self.docs_dir.rglob("*")):
            if not path.is_file() or path.suffix.lower() not in SUPPORTED_SUFFIXES:
                continue
            files += 1
            text = path.read_text(encoding="utf-8")
            for chunk in chunk_text(path, text, self.docs_dir):
                self.repository.add_doc_chunk(chunk)
                chunks += 1
        return {"files_indexed": files, "chunks_indexed": chunks, "docs_dir": str(self.docs_dir)}

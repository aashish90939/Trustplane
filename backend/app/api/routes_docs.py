from datetime import datetime, timezone
from pathlib import Path
import re

from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, Query

from app.config import Settings
from app.core.llm_provider import LLMProvider
from app.dependencies import get_repository, get_settings_dependency
from app.rag.ingest import DocumentIngestor
from app.rag.retriever import KeywordRetriever
from app.storage.repositories import RunRepository

router = APIRouter()


class DocUploadPayload(BaseModel):
    filename: str
    content: str


def _latest_chunk_by_source(repository: RunRepository) -> dict[str, dict]:
    by_source: dict[str, dict] = {}
    for chunk in repository.list_doc_chunks():
        source = chunk["source_file"]
        entry = by_source.setdefault(
            source,
            {
                "source_file": source,
                "title": chunk["title"],
                "category": chunk["category"],
                "chunk_count": 0,
                "updated_at": chunk["created_at"],
                "sample_snippet": "",
            },
        )
        entry["chunk_count"] += 1
        entry["updated_at"] = max(entry["updated_at"], chunk["created_at"])
        if not entry["sample_snippet"]:
            clean = " ".join(line.strip() for line in chunk["content"].splitlines() if line.strip())
            entry["sample_snippet"] = clean[:220] + ("…" if len(clean) > 220 else "")
    return by_source


def _safe_parse_iso(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def _source_operations_payload(repository: RunRepository, settings: Settings) -> dict:
    docs_dir = Path(settings.resolved_demo_docs_dir).resolve()
    upload_dir = (docs_dir / "uploads").resolve()
    by_source = _latest_chunk_by_source(repository)

    sources = []
    total_built_in = 0
    total_uploaded = 0
    missing_files = 0
    modified_since_index = 0

    for source_file, item in sorted(by_source.items(), key=lambda pair: pair[0]):
        origin = "uploaded" if source_file.startswith("uploads/") else "built_in"
        if origin == "uploaded":
            total_uploaded += 1
        else:
            total_built_in += 1

        path = (docs_dir / source_file).resolve()
        in_scope = docs_dir in path.parents or path == docs_dir
        exists_on_disk = in_scope and path.is_file()
        file_last_modified_at = None
        sync_status = "indexed_only"

        indexed_at = _safe_parse_iso(item["updated_at"])
        if exists_on_disk:
            stat = path.stat()
            file_last_modified_at = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat()
            modified_at = _safe_parse_iso(file_last_modified_at)
            if indexed_at and modified_at and modified_at > indexed_at:
                sync_status = "modified_since_index"
                modified_since_index += 1
            else:
                sync_status = "indexed"
        else:
            sync_status = "missing"
            missing_files += 1

        sources.append(
            {
                **item,
                "origin": origin,
                "absolute_path": str(path),
                "exists_on_disk": exists_on_disk,
                "file_last_modified_at": file_last_modified_at,
                "sync_status": sync_status,
            }
        )

    return {
        "filesystem_mode": "local_indexed_filesystem",
        "docs_root": str(docs_dir),
        "upload_root": str(upload_dir),
        "source_summary": {
            "total_sources": len(sources),
            "built_in_sources": total_built_in,
            "uploaded_sources": total_uploaded,
            "missing_files": missing_files,
            "modified_since_index": modified_since_index,
        },
        "sources": sources,
    }


@router.post("/docs/ingest")
def ingest_docs(repository: RunRepository = Depends(get_repository), settings: Settings = Depends(get_settings_dependency)):
    return DocumentIngestor(repository, settings.resolved_demo_docs_dir).ingest(reset=True)


@router.get("/docs/search")
def search_docs(
    q: str = Query(min_length=2),
    top_k: int = Query(default=8, ge=1, le=20),
    category: str | None = None,
    repository: RunRepository = Depends(get_repository),
):
    return {"query": q, "results": KeywordRetriever(repository).search(q, top_k=top_k, category=category)}


@router.get("/docs/query-expand")
def expand_query(
    q: str = Query(min_length=2),
    settings: Settings = Depends(get_settings_dependency),
):
    return LLMProvider(settings).expand_query(q)


@router.get("/docs/sources")
def list_doc_sources(repository: RunRepository = Depends(get_repository)):
    sources = sorted(_latest_chunk_by_source(repository).values(), key=lambda item: (item["category"], item["source_file"]))
    return {"sources": sources}


@router.get("/docs/operations")
def get_doc_operations(
    repository: RunRepository = Depends(get_repository),
    settings: Settings = Depends(get_settings_dependency),
):
    return _source_operations_payload(repository, settings)


@router.get("/docs/source")
def get_doc_source(
    source_file: str = Query(min_length=1),
    repository: RunRepository = Depends(get_repository),
    settings: Settings = Depends(get_settings_dependency),
):
    chunks = [chunk for chunk in repository.list_doc_chunks() if chunk["source_file"] == source_file]
    if not chunks:
        raise HTTPException(status_code=404, detail="Source file not found in indexed knowledge base.")

    docs_dir = Path(settings.resolved_demo_docs_dir).resolve()
    target = (docs_dir / source_file).resolve()
    content = ""
    read_mode = "indexed_reconstruction"
    if docs_dir in target.parents or target == docs_dir:
        if target.is_file():
            content = target.read_text(encoding="utf-8")
            read_mode = "filesystem"

    if not content:
        content = "\n\n".join(chunk["content"] for chunk in chunks)

    preview_chunks = []
    for chunk in chunks:
        clean = " ".join(line.strip() for line in chunk["content"].splitlines() if line.strip())
        preview_chunks.append(
            {
                "chunk_id": chunk["id"],
                "title": chunk["title"],
                "category": chunk["category"],
                "snippet": clean[:240] + ("…" if len(clean) > 240 else ""),
                "char_count": len(chunk["content"]),
            }
        )

    return {
        "source_file": source_file,
        "title": chunks[0]["title"],
        "category": chunks[0]["category"],
        "chunk_count": len(chunks),
        "updated_at": max(chunk["created_at"] for chunk in chunks),
        "content": content,
        "read_mode": read_mode,
        "origin": "uploaded" if source_file.startswith("uploads/") else "built_in",
        "chunks": preview_chunks,
    }


@router.get("/docs/chunk/{chunk_id}")
def get_doc_chunk(chunk_id: str, repository: RunRepository = Depends(get_repository)):
    chunk = repository.get_doc_chunk(chunk_id)
    if not chunk:
        raise HTTPException(status_code=404, detail="Chunk not found in indexed knowledge base.")

    clean = " ".join(line.strip() for line in chunk["content"].splitlines() if line.strip())
    return {
        "chunk_id": chunk["id"],
        "source_file": chunk["source_file"],
        "title": chunk["title"],
        "category": chunk["category"],
        "content": chunk["content"],
        "snippet": clean[:520] + ("…" if len(clean) > 520 else ""),
        "char_count": len(chunk["content"]),
        "updated_at": chunk["created_at"],
    }


@router.post("/docs/upload")
def upload_doc(
    payload: DocUploadPayload,
    repository: RunRepository = Depends(get_repository),
    settings: Settings = Depends(get_settings_dependency),
):
    suffix = Path(payload.filename or "").suffix.lower()
    if suffix not in {".md", ".txt"}:
        raise HTTPException(status_code=400, detail="Only .md and .txt knowledge files are supported.")

    docs_dir = Path(settings.resolved_demo_docs_dir)
    upload_dir = docs_dir / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)

    safe_stem = re.sub(r"[^a-zA-Z0-9._-]+", "-", Path(payload.filename or "uploaded-doc").stem).strip("-") or "uploaded-doc"
    safe_name = f"{safe_stem}{suffix}"
    target = upload_dir / safe_name

    target.write_text(payload.content, encoding="utf-8")
    ingest_result = DocumentIngestor(repository, settings.resolved_demo_docs_dir).ingest(reset=True)
    return {
        "uploaded": {
            "filename": safe_name,
            "source_file": str(target.relative_to(docs_dir)),
            "bytes": len(payload.content.encode("utf-8")),
        },
        **ingest_result,
    }

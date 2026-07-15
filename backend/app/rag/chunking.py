from pathlib import Path
from typing import Dict, List
from uuid import uuid5, NAMESPACE_URL

from app.rag.embeddings import tokenize


def infer_category(path: Path) -> str:
    parts = {p.lower() for p in path.parts}
    if "runbooks" in parts:
        return "runbook"
    if "incidents" in parts:
        return "incident"
    if "architecture" in parts:
        return "architecture"
    return "document"


def infer_title(text: str, path: Path) -> str:
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith("#"):
            return stripped.lstrip("#").strip()
    return path.stem.replace("-", " ").title()


def chunk_text(path: Path, text: str, root: Path, max_chars: int = 1200) -> List[Dict]:
    rel = path.relative_to(root).as_posix()
    title = infer_title(text, path)
    category = infer_category(path)
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    chunks: List[str] = []
    current = ""
    for paragraph in paragraphs:
        if len(current) + len(paragraph) + 2 <= max_chars:
            current = f"{current}\n\n{paragraph}".strip()
        else:
            if current:
                chunks.append(current)
            current = paragraph
    if current:
        chunks.append(current)

    output = []
    for idx, content in enumerate(chunks):
        chunk_id = f"chunk_{uuid5(NAMESPACE_URL, rel + ':' + str(idx)).hex[:16]}"
        output.append({
            "id": chunk_id,
            "source_file": rel,
            "title": title,
            "category": category,
            "content": content,
            "tokens": tokenize(content + " " + title + " " + category + " " + rel),
        })
    return output

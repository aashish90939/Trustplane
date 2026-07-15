class LocalVectorStore:
    """Placeholder abstraction for replacing keyword retrieval with Chroma/Qdrant later.

    The MVP intentionally uses lightweight local keyword retrieval so the demo runs
    without external services or model downloads.
    """

    backend = "keyword_fallback"

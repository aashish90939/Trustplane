import math
import re
from collections import Counter
from typing import Dict, Iterable, List, Sequence

TOKEN_RE = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9_-]+")
STOPWORDS = {
    "the", "and", "for", "with", "from", "that", "this", "are", "was", "were", "has", "have", "had", "into",
    "service", "auth", "review", "recent", "notes", "documentation", "identify", "needed", "team", "your", "their",
    "about", "using", "through", "should", "would", "could", "than", "then", "there", "what", "when", "where",
}
SYNONYMS = {
    "rollback": ["revert", "restore", "previous", "sop", "runbook"],
    "monitoring": ["dashboards", "alerts", "metrics", "observability"],
    "database": ["db", "schema", "migration", "migrations"],
    "github": ["repository", "repo", "issue", "pull", "deployment"],
    "website": ["site", "web", "deployed", "production", "public"],
    "nsnrw": ["website", "membership", "signup", "nrw"],
    "security": ["headers", "csp", "hsts", "xss", "policy"],
}


def normalize_token(token: str) -> str:
    token = token.lower().strip("_-")
    if token.endswith("ies") and len(token) > 4:
        return token[:-3] + "y"
    if token.endswith("s") and len(token) > 4 and not token.endswith("ss"):
        return token[:-1]
    return token


def tokenize(text: str, expand: bool = False) -> List[str]:
    raw_tokens = [normalize_token(t) for t in TOKEN_RE.findall(text)]
    expanded: List[str] = []
    for token in raw_tokens:
        if len(token) <= 2 or token in STOPWORDS:
            continue
        expanded.append(token)
        if "-" in token or "_" in token:
            expanded.extend(normalize_token(part) for part in re.split(r"[-_]", token) if len(part) > 2)
        if expand:
            expanded.extend(SYNONYMS.get(token, []))
    return [t for t in expanded if len(t) > 2 and t not in STOPWORDS]


def vectorize(text: str) -> Dict[str, int]:
    return dict(Counter(tokenize(text)))


def bm25_score(query_tokens: Sequence[str], doc_tokens: Sequence[str], corpus_tokens: Sequence[Sequence[str]]) -> float:
    if not query_tokens or not doc_tokens:
        return 0.0
    n_docs = max(1, len(corpus_tokens))
    avg_len = sum(len(tokens) for tokens in corpus_tokens) / n_docs if corpus_tokens else 1.0
    doc_counter = Counter(doc_tokens)
    score = 0.0
    k1 = 1.5
    b = 0.75
    doc_len = max(1, len(doc_tokens))
    for term in Counter(query_tokens):
        freq = doc_counter.get(term, 0)
        if freq == 0:
            continue
        doc_freq = sum(1 for tokens in corpus_tokens if term in tokens)
        idf = math.log(1 + ((n_docs - doc_freq + 0.5) / (doc_freq + 0.5)))
        denom = freq + k1 * (1 - b + b * (doc_len / max(1.0, avg_len)))
        score += idf * ((freq * (k1 + 1)) / denom)
    coverage = len(set(query_tokens) & set(doc_tokens)) / max(1, len(set(query_tokens)))
    return round(score + coverage, 4)


def cosine_like_score(query_tokens: Iterable[str], doc_tokens: Iterable[str]) -> float:
    q = Counter(query_tokens)
    d = Counter(doc_tokens)
    if not q or not d:
        return 0.0
    overlap = sum(min(q[t], d[t]) for t in q)
    coverage = overlap / max(1, len(q))
    precision = overlap / max(1, len(d))
    return round((coverage * 0.85) + (precision * 0.15), 4)

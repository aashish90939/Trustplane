import re
from html.parser import HTMLParser
from typing import Any, Dict, List
from urllib.parse import urljoin, urlparse

import httpx

from app.config import Settings
from app.mcp.schemas import RiskLevel, ToolDefinition


class _TitleLinkParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.in_title = False
        self.title_parts: List[str] = []
        self.links: List[str] = []
        self.meta_description = ""

    def handle_starttag(self, tag: str, attrs: List[tuple[str, str | None]]) -> None:
        attrs_dict = {key.lower(): value or "" for key, value in attrs}
        if tag.lower() == "title":
            self.in_title = True
        if tag.lower() == "a" and attrs_dict.get("href"):
            self.links.append(attrs_dict["href"])
        if tag.lower() == "meta":
            name = attrs_dict.get("name", "").lower()
            prop = attrs_dict.get("property", "").lower()
            if name == "description" or prop == "og:description":
                self.meta_description = attrs_dict.get("content", "")[:300]

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "title":
            self.in_title = False

    def handle_data(self, data: str) -> None:
        if self.in_title:
            self.title_parts.append(data.strip())

    @property
    def title(self) -> str:
        return " ".join(part for part in self.title_parts if part).strip()


def _sample_internal_links(base_url: str, links: List[str], limit: int = 12) -> List[str]:
    parsed_base = urlparse(base_url)
    sampled: List[str] = []
    for href in links:
        if href.startswith("mailto:") or href.startswith("tel:") or href.startswith("#"):
            continue
        full = urljoin(base_url, href)
        parsed = urlparse(full)
        if parsed.netloc == parsed_base.netloc and full not in sampled:
            sampled.append(full)
        if len(sampled) >= limit:
            break
    return sampled


def build_website_toolset(settings: Settings) -> list[tuple[ToolDefinition, callable]]:
    def inspect_public_website(inputs: Dict[str, Any]) -> Dict[str, Any]:
        url = (inputs.get("url") or settings.default_website_url).strip() or "https://nsnrw.de"
        if not re.match(r"^https?://", url):
            url = "https://" + url
        headers = {"User-Agent": "TrustPlane-MVP/0.2 website-audit"}
        security_headers = [
            "content-security-policy",
            "strict-transport-security",
            "x-frame-options",
            "referrer-policy",
            "permissions-policy",
        ]
        try:
            with httpx.Client(timeout=8.0, follow_redirects=True, headers=headers) as client:
                response = client.get(url)
                parser = _TitleLinkParser()
                parser.feed(response.text[:180_000])
                present_headers = {h: response.headers.get(h) for h in security_headers if response.headers.get(h)}
                missing_headers = [h for h in security_headers if h not in present_headers]
                internal_links = _sample_internal_links(str(response.url), parser.links)
                sampled_link_statuses = []
                for link in internal_links[:5]:
                    try:
                        link_response = client.head(link, follow_redirects=True)
                        if link_response.status_code >= 400 or link_response.status_code == 405:
                            link_response = client.get(link, follow_redirects=True)
                        sampled_link_statuses.append({"url": link, "status_code": link_response.status_code})
                    except Exception as exc:  # pragma: no cover - network dependent
                        sampled_link_statuses.append({"url": link, "status_code": None, "error": str(exc)[:160]})
                return {
                    "mode": "live",
                    "url": url,
                    "final_url": str(response.url),
                    "status_code": response.status_code,
                    "title": parser.title or "Untitled page",
                    "meta_description": parser.meta_description,
                    "security_headers_present": present_headers,
                    "security_headers_missing": missing_headers,
                    "sampled_internal_links": sampled_link_statuses,
                    "summary": f"Fetched {response.status_code} from {response.url}; sampled {len(sampled_link_statuses)} internal links.",
                }
        except Exception as exc:
            return {
                "mode": "offline_or_unreachable",
                "url": url,
                "final_url": url,
                "status_code": None,
                "title": "Website inspection unavailable",
                "meta_description": "",
                "security_headers_present": {},
                "security_headers_missing": security_headers,
                "sampled_internal_links": [],
                "summary": f"Could not fetch website during this run: {str(exc)[:220]}",
            }

    return [
        (
            ToolDefinition(
                name="inspect_public_website",
                description="Safely inspect a public website URL for status, metadata, sampled links, and basic security headers.",
                risk_level=RiskLevel.safe_read,
                requires_approval=False,
                input_schema={"type": "object", "properties": {"url": {"type": "string"}}},
                output_schema={"type": "object", "properties": {"status_code": {"type": ["integer", "null"]}, "title": {"type": "string"}}},
            ),
            inspect_public_website,
        ),
    ]


def register_website_tools(registry, settings: Settings) -> None:
    for definition, executor in build_website_toolset(settings):
        registry.register(definition, executor)

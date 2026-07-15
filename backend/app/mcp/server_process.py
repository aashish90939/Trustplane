import sys

from app.config import get_settings
from app.mcp.server_runtime import serve_tool_server
from app.mcp.tools.github_tools import build_github_toolset
from app.mcp.tools.rag_tools import build_rag_toolset
from app.mcp.tools.website_tools import build_website_toolset
from app.mcp.tools.youtrack_tools import build_youtrack_toolset
from app.storage.db import Database
from app.storage.repositories import RunRepository


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: python -m app.mcp.server_process <rag|website|github|youtrack>")

    server_name = sys.argv[1].strip().lower()
    settings = get_settings()
    repository = RunRepository(Database(settings))

    if server_name == "rag":
        serve_tool_server(server_name, build_rag_toolset(repository))
        return
    if server_name == "website":
        serve_tool_server(server_name, build_website_toolset(settings))
        return
    if server_name == "github":
        serve_tool_server(server_name, build_github_toolset(repository, settings))
        return
    if server_name == "youtrack":
        serve_tool_server(server_name, build_youtrack_toolset(repository, settings))
        return
    raise SystemExit(f"unknown MCP server '{server_name}'")


if __name__ == "__main__":
    main()

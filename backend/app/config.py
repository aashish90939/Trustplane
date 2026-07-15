from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
BACKEND_ROOT = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=str(ROOT_ENV_FILE), env_file_encoding="utf-8", extra="ignore")

    trustplane_env: str = Field(default="development", alias="TRUSTPLANE_ENV")
    db_path: str = Field(default="./trustplane.db", alias="TRUSTPLANE_DB_PATH")
    demo_docs_dir: str = Field(default="./app/demo_data/rag_sources", alias="TRUSTPLANE_DEMO_DOCS_DIR")
    cors_origins: str = Field(default="http://localhost:3000,http://127.0.0.1:3000", alias="CORS_ORIGINS")
    default_website_url: str = Field(default="https://nsnrw.de", alias="TRUSTPLANE_DEFAULT_WEBSITE_URL")

    llm_provider: str = Field(default="mock", alias="LLM_PROVIDER")
    openai_api_key: str = Field(default="", alias="OPENAI_API_KEY")
    openai_base_url: str = Field(default="https://api.openai.com/v1", alias="OPENAI_BASE_URL")
    openai_model: str = Field(default="gpt-4o-mini", alias="OPENAI_MODEL")

    youtrack_base_url: str = Field(default="", alias="YOUTRACK_BASE_URL")
    youtrack_token: str = Field(default="", alias="YOUTRACK_TOKEN")
    youtrack_project_id: str = Field(default="DEMO", alias="YOUTRACK_PROJECT_ID")

    github_token: str = Field(default="", alias="GITHUB_TOKEN")
    github_repo: str = Field(default="", alias="GITHUB_REPO")
    github_api_base_url: str = Field(default="https://api.github.com", alias="GITHUB_API_BASE_URL")

    @property
    def llm_mode(self) -> str:
        provider = self.llm_provider.strip().lower()
        if provider == "mock":
            return "mock"
        if provider == "openai" and self.openai_api_key.strip():
            return "real"
        return "misconfigured"

    @property
    def youtrack_mode(self) -> str:
        if self.youtrack_base_url.strip() and self.youtrack_token.strip():
            return "real"
        return "mock"

    @property
    def github_mode(self) -> str:
        if self.github_token.strip() and self.github_repo.strip():
            return "real"
        if self.github_repo.strip():
            return "repo_configured_mock_auth"
        return "mock"

    @property
    def mcp_mode(self) -> str:
        return "stdio_subprocess"

    @property
    def acp_mode(self) -> str:
        return "stdio_subprocess"

    @property
    def resolved_db_path(self) -> str:
        path = Path(self.db_path).expanduser()
        if not path.is_absolute():
            path = BACKEND_ROOT / path
        return str(path.resolve())

    @property
    def resolved_demo_docs_dir(self) -> str:
        path = Path(self.demo_docs_dir).expanduser()
        if not path.is_absolute():
            path = BACKEND_ROOT / path
        return str(path.resolve())

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()

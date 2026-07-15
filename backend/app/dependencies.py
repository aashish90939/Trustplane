from functools import lru_cache

from app.config import Settings, get_settings
from app.core.orchestrator import TrustPlaneRuntime
from app.storage.db import Database
from app.storage.repositories import RunRepository


@lru_cache
def get_database() -> Database:
    return Database(get_settings())


@lru_cache
def get_repository_singleton() -> RunRepository:
    return RunRepository(get_database())


@lru_cache
def get_runtime_singleton() -> TrustPlaneRuntime:
    return TrustPlaneRuntime(get_repository_singleton(), get_settings())


def get_settings_dependency() -> Settings:
    return get_settings()


def get_repository() -> RunRepository:
    return get_repository_singleton()


def get_runtime() -> TrustPlaneRuntime:
    return get_runtime_singleton()

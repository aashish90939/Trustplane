from app.storage.repositories import RunRepository


class EventBus:
    def __init__(self, repository: RunRepository):
        self.repository = repository

    def emit(self, run_id: str, type_: str, title: str, detail: str, data=None):
        return self.repository.add_event(run_id, type_, title, detail, data or {})

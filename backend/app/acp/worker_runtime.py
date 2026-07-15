from typing import Any, Callable, Dict

from app.ipc import serve_jsonrpc_forever


def serve_worker(worker_name: str, handlers: Dict[str, Callable[[Dict[str, Any]], Dict[str, Any]]]) -> None:
    def list_tasks(_: Dict[str, Any]) -> Dict[str, Any]:
        return {"worker_name": worker_name, "transport": "stdio", "tasks": sorted(handlers)}

    def execute_task(params: Dict[str, Any]) -> Dict[str, Any]:
        task_name = params.get("task_name")
        payload = params.get("payload") or {}
        if task_name not in handlers:
            raise KeyError(f"Unknown ACP task '{task_name}' on worker '{worker_name}'.")
        return handlers[task_name](payload)

    serve_jsonrpc_forever(
        {
            "tasks/list": list_tasks,
            "tasks/execute": execute_task,
        },
        stdin=__import__("sys").stdin,
        stdout=__import__("sys").stdout,
    )

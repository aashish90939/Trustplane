import json
import sqlite3
from typing import Any, Dict, Iterable, List, Optional

from app.acp.schemas import new_id, utc_now
from app.storage.db import Database


def _json(data: Any) -> str:
    return json.dumps(data, ensure_ascii=False, default=str)


def _loads(data: Optional[str], fallback: Any = None) -> Any:
    if data is None:
        return fallback
    return json.loads(data)


class RunRepository:
    def __init__(self, db: Database):
        self.db = db

    def create_run(self, run_id: str, user_request: str) -> None:
        now = utc_now()
        with self.db.connect() as conn:
            conn.execute(
                "INSERT INTO runs (id, user_request, status, answer, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                (run_id, user_request, "running", "", now, now),
            )

    def update_run(self, run_id: str, *, status: Optional[str] = None, answer: Optional[str] = None, final_issue_url: Optional[str] = None) -> None:
        fields, params = [], []
        if status is not None:
            fields.append("status = ?")
            params.append(status)
        if answer is not None:
            fields.append("answer = ?")
            params.append(answer)
        if final_issue_url is not None:
            fields.append("final_issue_url = ?")
            params.append(final_issue_url)
        fields.append("updated_at = ?")
        params.append(utc_now())
        params.append(run_id)
        with self.db.connect() as conn:
            conn.execute(f"UPDATE runs SET {', '.join(fields)} WHERE id = ?", params)

    def add_event(self, run_id: str, type_: str, title: str, detail: str, data: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        now = utc_now()
        event = {"id": new_id("evt"), "run_id": run_id, "type": type_, "title": title, "detail": detail, "data": data or {}, "created_at": now}
        with self.db.connect() as conn:
            conn.execute(
                "INSERT INTO events (id, run_id, type, title, detail, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (event["id"], run_id, type_, title, detail, _json(event["data"]), now),
            )
        return event

    def add_acp_message(self, run_id: str, data: Dict[str, Any]) -> None:
        with self.db.connect() as conn:
            conn.execute(
                "INSERT INTO acp_messages (id, run_id, data, created_at) VALUES (?, ?, ?, ?)",
                (data["id"], run_id, _json(data), data.get("created_at", utc_now())),
            )

    def add_evidence(self, run_id: str, item: Dict[str, Any]) -> None:
        evidence_id = item.get("id") or new_id("ev")
        now = utc_now()
        with self.db.connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO evidence
                  (id, run_id, chunk_id, source_file, title, category, snippet, score, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (evidence_id, run_id, item["chunk_id"], item["source_file"], item["title"], item["category"], item["snippet"], float(item.get("score", 0)), now),
            )

    def add_tool_trace(self, run_id: str, trace: Dict[str, Any]) -> None:
        with self.db.connect() as conn:
            conn.execute(
                "INSERT INTO tool_traces (id, run_id, data, created_at) VALUES (?, ?, ?, ?)",
                (trace["id"], run_id, _json(trace), trace.get("created_at", utc_now())),
            )

    def add_policy_decision(self, run_id: str, decision: Dict[str, Any]) -> None:
        with self.db.connect() as conn:
            conn.execute(
                "INSERT OR REPLACE INTO policy_decisions (action_id, run_id, data, created_at) VALUES (?, ?, ?, ?)",
                (decision["action_id"], run_id, _json(decision), utc_now()),
            )

    def create_action(self, action_id: str, run_id: str, tool_name: str, payload: Dict[str, Any], policy_decision: Dict[str, Any], status: str = "pending_approval") -> None:
        now = utc_now()
        with self.db.connect() as conn:
            conn.execute(
                """
                INSERT INTO actions (id, run_id, tool_name, status, payload, result, policy_decision, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (action_id, run_id, tool_name, status, _json(payload), None, _json(policy_decision), now, now),
            )

    def get_action(self, action_id: str) -> Optional[Dict[str, Any]]:
        with self.db.connect() as conn:
            row = conn.execute("SELECT * FROM actions WHERE id = ?", (action_id,)).fetchone()
        if not row:
            return None
        return {
            "id": row["id"],
            "run_id": row["run_id"],
            "tool_name": row["tool_name"],
            "status": row["status"],
            "payload": _loads(row["payload"], {}),
            "result": _loads(row["result"], None),
            "policy_decision": _loads(row["policy_decision"], {}),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    def list_action_inbox(self, *, status: Optional[str] = None, limit: int = 50) -> Dict[str, Any]:
        where = ""
        params: List[Any] = []
        if status:
            where = "WHERE a.status = ?"
            params.append(status)

        summary = {"total_actions": 0, "pending_approval": 0, "executed": 0, "rejected": 0, "cancelled": 0}
        with self.db.connect() as conn:
            counts = conn.execute(
                """
                SELECT status, COUNT(*) AS count
                FROM actions
                GROUP BY status
                """
            ).fetchall()
            for row in counts:
                summary["total_actions"] += row["count"]
                if row["status"] in summary:
                    summary[row["status"]] = row["count"]

            rows = conn.execute(
                f"""
                SELECT
                    a.*,
                    r.status AS run_status,
                    r.user_request,
                    r.final_issue_url,
                    r.created_at AS run_created_at,
                    r.updated_at AS run_updated_at,
                    COALESCE(ev.evidence_count, 0) AS evidence_count
                FROM actions a
                JOIN runs r ON r.id = a.run_id
                LEFT JOIN (
                    SELECT run_id, COUNT(*) AS evidence_count
                    FROM evidence
                    GROUP BY run_id
                ) ev ON ev.run_id = a.run_id
                {where}
                ORDER BY
                    CASE
                        WHEN a.status = 'pending_approval' THEN 0
                        WHEN a.status = 'executed' THEN 1
                        WHEN a.status = 'rejected' THEN 2
                        WHEN a.status = 'cancelled' THEN 3
                        ELSE 4
                    END,
                    a.updated_at DESC
                LIMIT ?
                """,
                [*params, limit],
            ).fetchall()

        actions = [
            {
                "id": row["id"],
                "run_id": row["run_id"],
                "run_status": row["run_status"],
                "user_request": row["user_request"],
                "final_issue_url": row["final_issue_url"],
                "run_created_at": row["run_created_at"],
                "run_updated_at": row["run_updated_at"],
                "tool_name": row["tool_name"],
                "status": row["status"],
                "payload": _loads(row["payload"], {}),
                "result": _loads(row["result"], None),
                "policy_decision": _loads(row["policy_decision"], {}),
                "evidence_count": row["evidence_count"],
                "created_at": row["created_at"],
                "updated_at": row["updated_at"],
            }
            for row in rows
        ]

        return {
            "inbox_mode": "operator_approval_queue",
            "summary": summary,
            "actions": actions,
        }

    def update_action(self, action_id: str, *, status: str, result: Optional[Dict[str, Any]] = None) -> None:
        with self.db.connect() as conn:
            conn.execute(
                "UPDATE actions SET status = ?, result = ?, updated_at = ? WHERE id = ?",
                (status, _json(result) if result is not None else None, utc_now(), action_id),
            )

    def delete_run(self, run_id: str) -> Optional[Dict[str, Any]]:
        with self.db.connect() as conn:
            run = conn.execute("SELECT id, final_issue_url FROM runs WHERE id = ?", (run_id,)).fetchone()
            if not run:
                return None
            deleted_records = self._delete_run_graph(conn, run_id, delete_all_mock_issues=False)

        return {
            "deleted_run_id": run_id,
            "deleted_records": deleted_records,
            "deleted_record_count": sum(deleted_records.values()),
        }

    def delete_all_runs(self) -> Dict[str, Any]:
        with self.db.connect() as conn:
            run_count = conn.execute("SELECT COUNT(*) AS c FROM runs").fetchone()["c"]
            deleted_records = self._delete_all_run_graph(conn)

        return {
            "deleted_run_count": run_count,
            "deleted_records": deleted_records,
            "deleted_record_count": sum(deleted_records.values()),
        }

    def add_doc_chunk(self, chunk: Dict[str, Any]) -> None:
        with self.db.connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO doc_chunks (id, source_file, title, category, content, tokens, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (chunk["id"], chunk["source_file"], chunk["title"], chunk["category"], chunk["content"], _json(chunk["tokens"]), utc_now()),
            )

    def clear_doc_chunks(self) -> None:
        with self.db.connect() as conn:
            conn.execute("DELETE FROM doc_chunks")

    def list_doc_chunks(self) -> List[Dict[str, Any]]:
        with self.db.connect() as conn:
            rows = conn.execute("SELECT * FROM doc_chunks").fetchall()
        return [
            {
                "id": row["id"],
                "source_file": row["source_file"],
                "title": row["title"],
                "category": row["category"],
                "content": row["content"],
                "tokens": _loads(row["tokens"], []),
                "created_at": row["created_at"],
            }
            for row in rows
        ]

    def get_doc_chunk(self, chunk_id: str) -> Optional[Dict[str, Any]]:
        with self.db.connect() as conn:
            row = conn.execute("SELECT * FROM doc_chunks WHERE id = ?", (chunk_id,)).fetchone()
        if not row:
            return None
        return {
            "id": row["id"],
            "source_file": row["source_file"],
            "title": row["title"],
            "category": row["category"],
            "content": row["content"],
            "tokens": _loads(row["tokens"], []),
            "created_at": row["created_at"],
        }

    def create_mock_issue(self, title: str, body: str, project_id: str = "DEMO") -> Dict[str, Any]:
        now = utc_now()
        with self.db.connect() as conn:
            count = conn.execute("SELECT COUNT(*) AS c FROM mock_issues").fetchone()["c"]
            issue_id = f"{project_id}-{count + 1:03d}"
            url = f"https://youtrack.mock.local/issue/{issue_id}"
            conn.execute(
                "INSERT INTO mock_issues (id, title, body, url, created_at) VALUES (?, ?, ?, ?, ?)",
                (issue_id, title, body, url, now),
            )
        return {"issue_id": issue_id, "url": url, "mode": "mock", "created_at": now}

    def _delete_run_graph(self, conn: sqlite3.Connection, run_id: str, *, delete_all_mock_issues: bool) -> Dict[str, int]:
        action_rows = conn.execute("SELECT result FROM actions WHERE run_id = ?", (run_id,)).fetchall()
        deleted_records: Dict[str, int] = {}

        for table in ["acp_messages", "events", "evidence", "tool_traces", "policy_decisions", "actions"]:
            count = conn.execute(f"SELECT COUNT(*) AS c FROM {table} WHERE run_id = ?", (run_id,)).fetchone()["c"]
            conn.execute(f"DELETE FROM {table} WHERE run_id = ?", (run_id,))
            deleted_records[table] = count

        mock_issue_ids = self._linked_mock_issue_ids(action_rows)
        if delete_all_mock_issues:
            deleted_records["mock_issues"] = conn.execute("SELECT COUNT(*) AS c FROM mock_issues").fetchone()["c"]
            conn.execute("DELETE FROM mock_issues")
        else:
            deleted_records["mock_issues"] = 0
            for issue_id in mock_issue_ids:
                deleted_records["mock_issues"] += conn.execute("DELETE FROM mock_issues WHERE id = ?", (issue_id,)).rowcount

        deleted_records["runs"] = conn.execute("DELETE FROM runs WHERE id = ?", (run_id,)).rowcount
        return deleted_records

    def _delete_all_run_graph(self, conn: sqlite3.Connection) -> Dict[str, int]:
        deleted_records: Dict[str, int] = {}
        for table in ["acp_messages", "events", "evidence", "tool_traces", "policy_decisions", "actions", "runs", "mock_issues"]:
            deleted_records[table] = conn.execute(f"SELECT COUNT(*) AS c FROM {table}").fetchone()["c"]
            conn.execute(f"DELETE FROM {table}")
        return deleted_records

    def _linked_mock_issue_ids(self, action_rows: Iterable[sqlite3.Row]) -> List[str]:
        issue_ids: List[str] = []
        for row in action_rows:
            result = _loads(row["result"], {})
            if not isinstance(result, dict):
                continue
            issue_id = result.get("issue_id")
            url = str(result.get("url") or "")
            if issue_id and "mock.local" in url:
                issue_ids.append(str(issue_id))
        return list(dict.fromkeys(issue_ids))

    def list_runs(self, limit: int = 20) -> List[Dict[str, Any]]:
        with self.db.connect() as conn:
            rows = conn.execute(
                """
                SELECT
                    r.id,
                    r.status,
                    r.user_request,
                    r.final_issue_url,
                    r.created_at,
                    r.updated_at,
                    COALESCE(ev.evidence_count, 0) AS evidence_count,
                    COALESCE(tt.tool_trace_count, 0) AS tool_trace_count,
                    COALESCE(ac.acp_count, 0) AS acp_count,
                    COALESCE(a.action_count, 0) AS action_count,
                    COALESCE(a.pending_action_count, 0) AS pending_action_count
                FROM runs r
                LEFT JOIN (
                    SELECT run_id, COUNT(*) AS evidence_count
                    FROM evidence
                    GROUP BY run_id
                ) ev ON ev.run_id = r.id
                LEFT JOIN (
                    SELECT run_id, COUNT(*) AS tool_trace_count
                    FROM tool_traces
                    GROUP BY run_id
                ) tt ON tt.run_id = r.id
                LEFT JOIN (
                    SELECT run_id, COUNT(*) AS acp_count
                    FROM acp_messages
                    GROUP BY run_id
                ) ac ON ac.run_id = r.id
                LEFT JOIN (
                    SELECT
                        run_id,
                        COUNT(*) AS action_count,
                        SUM(CASE WHEN status = 'pending_approval' THEN 1 ELSE 0 END) AS pending_action_count
                    FROM actions
                    GROUP BY run_id
                ) a ON a.run_id = r.id
                ORDER BY r.updated_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()

        return [
            {
                "run_id": row["id"],
                "status": row["status"],
                "user_request": row["user_request"],
                "final_issue_url": row["final_issue_url"],
                "created_at": row["created_at"],
                "updated_at": row["updated_at"],
                "evidence_count": row["evidence_count"],
                "tool_trace_count": row["tool_trace_count"],
                "acp_count": row["acp_count"],
                "action_count": row["action_count"],
                "pending_action_count": row["pending_action_count"],
            }
            for row in rows
        ]

    def get_run_state(self, run_id: str) -> Optional[Dict[str, Any]]:
        with self.db.connect() as conn:
            run = conn.execute("SELECT * FROM runs WHERE id = ?", (run_id,)).fetchone()
            if not run:
                return None
            events = conn.execute("SELECT * FROM events WHERE run_id = ? ORDER BY created_at", (run_id,)).fetchall()
            acp = conn.execute("SELECT * FROM acp_messages WHERE run_id = ? ORDER BY created_at", (run_id,)).fetchall()
            evidence = conn.execute("SELECT * FROM evidence WHERE run_id = ? ORDER BY score DESC, created_at", (run_id,)).fetchall()
            traces = conn.execute("SELECT * FROM tool_traces WHERE run_id = ? ORDER BY created_at", (run_id,)).fetchall()
            policies = conn.execute("SELECT * FROM policy_decisions WHERE run_id = ? ORDER BY created_at", (run_id,)).fetchall()
            actions = conn.execute("SELECT * FROM actions WHERE run_id = ? ORDER BY created_at", (run_id,)).fetchall()
        action_list = [
            {
                "id": row["id"],
                "run_id": row["run_id"],
                "tool_name": row["tool_name"],
                "status": row["status"],
                "payload": _loads(row["payload"], {}),
                "result": _loads(row["result"], None),
                "policy_decision": _loads(row["policy_decision"], {}),
                "created_at": row["created_at"],
                "updated_at": row["updated_at"],
            }
            for row in actions
        ]
        return {
            "run_id": run["id"],
            "status": run["status"],
            "user_request": run["user_request"],
            "answer": run["answer"],
            "final_issue_url": run["final_issue_url"],
            "events": [
                {"id": r["id"], "run_id": r["run_id"], "type": r["type"], "title": r["title"], "detail": r["detail"], "data": _loads(r["data"], {}), "created_at": r["created_at"]}
                for r in events
            ],
            "acp_messages": [_loads(r["data"], {}) for r in acp],
            "evidence": [
                {"id": r["id"], "run_id": r["run_id"], "chunk_id": r["chunk_id"], "source_file": r["source_file"], "title": r["title"], "category": r["category"], "snippet": r["snippet"], "score": r["score"], "created_at": r["created_at"]}
                for r in evidence
            ],
            "tool_traces": [_loads(r["data"], {}) for r in traces],
            "policy_decisions": [_loads(r["data"], {}) for r in policies],
            "pending_actions": [a for a in action_list if a["status"] == "pending_approval"],
            "actions": action_list,
        }

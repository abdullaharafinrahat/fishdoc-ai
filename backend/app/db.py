from __future__ import annotations

import json
import sqlite3
from pathlib import Path

from .config import settings
from .models import CaseState, ChatMessage


def _get_sqlite_path() -> Path:
    url = settings.database_url
    if url.startswith("sqlite:///"):
        return Path(url.replace("sqlite:///", "", 1))
    return Path(url)


class LocalDatabase:
    """
    SQLite-backed case & chat repository for local execution.
    Structured behind a clean interface so PostgreSQL+pgvector / Supabase
    can be swapped in without changing assistant or API logic.
    """

    def __init__(self, db_path: Path | None = None) -> None:
        self.db_path = db_path or _get_sqlite_path()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS cases (
                    id TEXT PRIMARY KEY,
                    owner_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    language TEXT NOT NULL,
                    data_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS messages (
                    id TEXT PRIMARY KEY,
                    case_id TEXT NOT NULL,
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    quick_replies_json TEXT NOT NULL,
                    citations_json TEXT NOT NULL,
                    tool_calls_json TEXT NOT NULL,
                    photo_id TEXT,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY(case_id) REFERENCES cases(id) ON DELETE CASCADE
                )
                """
            )
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cases_owner ON cases(owner_id, updated_at DESC)")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_messages_case ON messages(case_id, created_at ASC)")
            conn.commit()

    def save_case(self, case: CaseState) -> CaseState:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO cases (id, owner_id, title, language, data_json, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    title = excluded.title,
                    language = excluded.language,
                    data_json = excluded.data_json,
                    updated_at = excluded.updated_at
                """,
                (
                    case.id,
                    case.owner_id,
                    case.title,
                    case.language,
                    case.model_dump_json(),
                    case.created_at,
                    case.updated_at,
                ),
            )
            conn.commit()
        return case

    def get_case(self, case_id: str, owner_id: str) -> CaseState | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT data_json FROM cases WHERE id = ? AND owner_id = ?",
                (case_id, owner_id),
            ).fetchone()
            if not row:
                return None
            return CaseState.model_validate_json(row["data_json"])

    def list_cases(self, owner_id: str) -> list[CaseState]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT data_json FROM cases WHERE owner_id = ? ORDER BY updated_at DESC",
                (owner_id,),
            ).fetchall()
            return [CaseState.model_validate_json(r["data_json"]) for r in rows]

    def delete_case(self, case_id: str, owner_id: str) -> bool:
        with self._connect() as conn:
            conn.execute(
                "DELETE FROM messages WHERE case_id IN (SELECT id FROM cases WHERE id = ? AND owner_id = ?)",
                (case_id, owner_id),
            )
            cur = conn.execute("DELETE FROM cases WHERE id = ? AND owner_id = ?", (case_id, owner_id))
            conn.commit()
            return cur.rowcount > 0

    def delete_all_for_owner(self, owner_id: str) -> int:
        with self._connect() as conn:
            conn.execute(
                "DELETE FROM messages WHERE case_id IN (SELECT id FROM cases WHERE owner_id = ?)",
                (owner_id,),
            )
            cur = conn.execute("DELETE FROM cases WHERE owner_id = ?", (owner_id,))
            conn.commit()
            return cur.rowcount

    def add_message(self, msg: ChatMessage) -> ChatMessage:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO messages (
                    id, case_id, role, content, quick_replies_json,
                    citations_json, tool_calls_json, photo_id, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    msg.id,
                    msg.case_id,
                    msg.role,
                    msg.content,
                    json.dumps(msg.quick_replies, ensure_ascii=False),
                    json.dumps(msg.citations, ensure_ascii=False),
                    json.dumps(msg.tool_calls, ensure_ascii=False),
                    msg.photo_id,
                    msg.created_at,
                ),
            )
            conn.commit()
        return msg

    def list_messages(self, case_id: str) -> list[ChatMessage]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM messages WHERE case_id = ? ORDER BY created_at ASC",
                (case_id,),
            ).fetchall()
            return [
                ChatMessage(
                    id=r["id"],
                    case_id=r["case_id"],
                    role=r["role"],
                    content=r["content"],
                    quick_replies=json.loads(r["quick_replies_json"]),
                    citations=json.loads(r["citations_json"]),
                    tool_calls=json.loads(r["tool_calls_json"]),
                    photo_id=r["photo_id"],
                    created_at=r["created_at"],
                )
                for r in rows
            ]


db = LocalDatabase()

"""SQLite persistence for resumes and job postings."""

import json
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator


_TABLE_FIELDS = {
    "resumes": (
        "id",
        "name",
        "summary",
        "content",
        "skills",
        "sections",
        "owner_id",
    ),
    "jobs": (
        "id",
        "company",
        "title",
        "description",
        "content",
        "required_skills",
        "required_qualifications",
        "preferred_qualifications",
        "source_url",
        "source_checked_at",
        "company_info",
        "company_info_source_url",
        "company_info_checked_at",
        "company_info_status",
        "owner_id",
    ),
    "analyses": (
        "id",
        "resume_id",
        "job_id",
        "match_score",
        "matched_skills",
        "missing_skills",
        "evidence",
        "requirement_matches",
        "recommendations",
        "owner_id",
    ),
    "users": ("id", "email", "name", "password_hash", "created_at"),
    "sessions": ("token_hash", "user_id", "expires_at"),
    "applications": (
        "id",
        "user_id",
        "job_id",
        "company",
        "title",
        "source_url",
        "source_checked_at",
        "company_info_status",
        "stage",
        "applied_at",
        "deadline_at",
        "next_action",
        "next_action_at",
        "notes",
        "created_at",
        "updated_at",
    ),
    "documents": (
        "id",
        "user_id",
        "title",
        "original_content",
        "content",
        "revision_reason",
        "created_at",
        "updated_at",
    ),
    "interviews": (
        "id",
        "user_id",
        "job_id",
        "resume_id",
        "application_id",
        "mode",
        "questions",
        "answers",
        "created_at",
        "updated_at",
    ),
}
_JSON_FIELDS = {
    "skills",
    "sections",
    "required_skills",
    "required_qualifications",
    "preferred_qualifications",
    "matched_skills",
    "missing_skills",
    "evidence",
    "requirement_matches",
    "recommendations",
    "questions",
    "answers",
}


def _database_path() -> Path:
    configured_path = os.getenv("RESUMEGAP_DB_PATH") or os.getenv("DATABASE_PATH")
    if configured_path:
        return Path(configured_path).expanduser().resolve()
    return Path(__file__).resolve().parents[1] / "resumegap.sqlite3"


@contextmanager
def _connect() -> Iterator[sqlite3.Connection]:
    path = _database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, timeout=10)
    connection.row_factory = sqlite3.Row
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize_database() -> None:
    """Create the tables if this is the first time the API is started."""
    with _connect() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS resumes (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                summary TEXT NOT NULL,
                content TEXT NOT NULL DEFAULT '',
                skills TEXT NOT NULL,
                sections TEXT NOT NULL DEFAULT '{}',
                owner_id TEXT
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                company TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                content TEXT NOT NULL DEFAULT '',
                required_skills TEXT NOT NULL,
                required_qualifications TEXT NOT NULL DEFAULT '[]',
                preferred_qualifications TEXT NOT NULL DEFAULT '[]',
                source_url TEXT,
                source_checked_at TEXT,
                company_info TEXT NOT NULL DEFAULT '',
                company_info_source_url TEXT,
                company_info_checked_at TEXT,
                company_info_status TEXT NOT NULL DEFAULT 'unknown',
                owner_id TEXT
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS analyses (
                id TEXT PRIMARY KEY,
                resume_id TEXT NOT NULL,
                job_id TEXT NOT NULL,
                match_score INTEGER NOT NULL,
                matched_skills TEXT NOT NULL,
                missing_skills TEXT NOT NULL,
                evidence TEXT NOT NULL DEFAULT '[]',
                requirement_matches TEXT NOT NULL DEFAULT '[]',
                recommendations TEXT NOT NULL,
                owner_id TEXT
            )
            """
        )
        _ensure_column(connection, "resumes", "owner_id", "TEXT")
        _ensure_column(
            connection, "resumes", "content", "TEXT NOT NULL DEFAULT ''"
        )
        _ensure_column(
            connection, "resumes", "sections", "TEXT NOT NULL DEFAULT '{}'"
        )
        _ensure_column(connection, "jobs", "source_url", "TEXT")
        _ensure_column(connection, "jobs", "content", "TEXT NOT NULL DEFAULT ''")
        _ensure_column(
            connection,
            "jobs",
            "required_qualifications",
            "TEXT NOT NULL DEFAULT '[]'",
        )
        _ensure_column(
            connection,
            "jobs",
            "preferred_qualifications",
            "TEXT NOT NULL DEFAULT '[]'",
        )
        _ensure_column(connection, "jobs", "source_checked_at", "TEXT")
        _ensure_column(
            connection, "jobs", "company_info", "TEXT NOT NULL DEFAULT ''"
        )
        _ensure_column(connection, "jobs", "company_info_source_url", "TEXT")
        _ensure_column(connection, "jobs", "company_info_checked_at", "TEXT")
        _ensure_column(
            connection,
            "jobs",
            "company_info_status",
            "TEXT NOT NULL DEFAULT 'unknown'",
        )
        _ensure_column(connection, "jobs", "owner_id", "TEXT")
        _ensure_column(connection, "analyses", "owner_id", "TEXT")
        _ensure_column(
            connection, "analyses", "evidence", "TEXT NOT NULL DEFAULT '[]'"
        )
        _ensure_column(
            connection,
            "analyses",
            "requirement_matches",
            "TEXT NOT NULL DEFAULT '[]'",
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                expires_at TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS applications (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                job_id TEXT,
                company TEXT NOT NULL,
                title TEXT NOT NULL,
                source_url TEXT,
                source_checked_at TEXT,
                company_info_status TEXT NOT NULL DEFAULT 'unknown',
                stage TEXT NOT NULL DEFAULT 'saved',
                applied_at TEXT,
                deadline_at TEXT,
                next_action TEXT,
                next_action_at TEXT,
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                original_content TEXT NOT NULL,
                content TEXT NOT NULL,
                revision_reason TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS document_revisions (
                id TEXT PRIMARY KEY,
                document_id TEXT NOT NULL,
                user_id TEXT NOT NULL,
                previous_content TEXT NOT NULL,
                content TEXT NOT NULL,
                reason TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS interviews (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                job_id TEXT,
                resume_id TEXT,
                application_id TEXT,
                mode TEXT NOT NULL,
                questions TEXT NOT NULL,
                answers TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )


def _encode_values(table: str, record: dict[str, Any]) -> tuple[Any, ...]:
    fields = _TABLE_FIELDS[table]
    return tuple(
        json.dumps(
            record.get(field, {} if field == "sections" else []), ensure_ascii=False
        )
        if field in _JSON_FIELDS
        else record.get(field)
        for field in fields
    )


def _decode_row(table: str, row: sqlite3.Row | None) -> dict[str, Any] | None:
    if row is None:
        return None
    record = dict(row)
    for field in _JSON_FIELDS.intersection(_TABLE_FIELDS[table]):
        record[field] = json.loads(record[field])
    return record


def _insert(table: str, record: dict[str, Any]) -> None:
    fields = _TABLE_FIELDS[table]
    columns = ", ".join(fields)
    placeholders = ", ".join("?" for _ in fields)
    with _connect() as connection:
        connection.execute(
            f"INSERT INTO {table} ({columns}) VALUES ({placeholders})",
            _encode_values(table, record),
        )


def _list(table: str, owner_id: str | None = None) -> list[dict[str, Any]]:
    with _connect() as connection:
        if table in {"resumes", "jobs", "analyses"}:
            rows = connection.execute(
                f"SELECT * FROM {table} WHERE owner_id IS ? ORDER BY rowid",
                (owner_id,),
            ).fetchall()
        else:
            rows = connection.execute(f"SELECT * FROM {table} ORDER BY rowid").fetchall()
    return [record for row in rows if (record := _decode_row(table, row)) is not None]


def _get(
    table: str, record_id: str, owner_id: str | None = None
) -> dict[str, Any] | None:
    with _connect() as connection:
        if table in {"resumes", "jobs", "analyses"}:
            row = connection.execute(
                f"SELECT * FROM {table} WHERE id = ? AND owner_id IS ?",
                (record_id, owner_id),
            ).fetchone()
        else:
            row = connection.execute(
                f"SELECT * FROM {table} WHERE id = ?", (record_id,)
            ).fetchone()
    return _decode_row(table, row)


def insert_resume(record: dict[str, Any], owner_id: str | None = None) -> None:
    record.setdefault("content", "")
    record["owner_id"] = owner_id
    _insert("resumes", record)


def list_resumes(owner_id: str | None = None) -> list[dict[str, Any]]:
    return _list("resumes", owner_id)


def get_resume(
    resume_id: str, owner_id: str | None = None
) -> dict[str, Any] | None:
    return _get("resumes", resume_id, owner_id)


def insert_job(record: dict[str, Any], owner_id: str | None = None) -> None:
    record.setdefault("content", "")
    record.setdefault("required_qualifications", [])
    record.setdefault("preferred_qualifications", [])
    record.setdefault("company_info", "")
    record["owner_id"] = owner_id
    _insert("jobs", record)


def list_jobs(owner_id: str | None = None) -> list[dict[str, Any]]:
    return _list("jobs", owner_id)


def get_job(job_id: str, owner_id: str | None = None) -> dict[str, Any] | None:
    return _get("jobs", job_id, owner_id)


def insert_analysis(record: dict[str, Any], owner_id: str | None = None) -> None:
    record["owner_id"] = owner_id
    _insert("analyses", record)


def get_analysis(
    analysis_id: str, owner_id: str | None = None
) -> dict[str, Any] | None:
    return _get("analyses", analysis_id, owner_id)


def _ensure_column(
    connection: sqlite3.Connection, table: str, column: str, declaration: str
) -> None:
    columns = {row["name"] for row in connection.execute(f"PRAGMA table_info({table})")}
    if column not in columns:
        connection.execute(f"ALTER TABLE {table} ADD COLUMN {column} {declaration}")


def create_user(record: dict[str, Any]) -> None:
    _insert("users", record)


def get_user_by_email(email: str) -> dict[str, Any] | None:
    with _connect() as connection:
        row = connection.execute(
            "SELECT * FROM users WHERE email = ? COLLATE NOCASE", (email,)
        ).fetchone()
    return dict(row) if row is not None else None


def get_user(user_id: str) -> dict[str, Any] | None:
    with _connect() as connection:
        row = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return dict(row) if row is not None else None


def create_session(token_hash: str, user_id: str, expires_at: str) -> None:
    _insert("sessions", {"token_hash": token_hash, "user_id": user_id, "expires_at": expires_at})


def get_user_for_session(token_hash: str, now: str) -> dict[str, Any] | None:
    with _connect() as connection:
        row = connection.execute(
            """
            SELECT users.* FROM sessions
            JOIN users ON users.id = sessions.user_id
            WHERE sessions.token_hash = ? AND sessions.expires_at > ?
            """,
            (token_hash, now),
        ).fetchone()
    return dict(row) if row is not None else None


def delete_session(token_hash: str) -> None:
    with _connect() as connection:
        connection.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))


def insert_application(record: dict[str, Any]) -> None:
    _insert("applications", record)


def list_applications(user_id: str) -> list[dict[str, Any]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT * FROM applications WHERE user_id = ? ORDER BY created_at DESC",
            (user_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def get_application(application_id: str, user_id: str) -> dict[str, Any] | None:
    with _connect() as connection:
        row = connection.execute(
            "SELECT * FROM applications WHERE id = ? AND user_id = ?",
            (application_id, user_id),
        ).fetchone()
    return dict(row) if row is not None else None


def update_application(
    application_id: str, user_id: str, changes: dict[str, Any]
) -> dict[str, Any] | None:
    if not changes:
        return get_application(application_id, user_id)
    assignments = ", ".join(f"{column} = ?" for column in changes)
    values = (*changes.values(), application_id, user_id)
    with _connect() as connection:
        connection.execute(
            f"UPDATE applications SET {assignments} WHERE id = ? AND user_id = ?",
            values,
        )
    return get_application(application_id, user_id)


def delete_application(application_id: str, user_id: str) -> bool:
    with _connect() as connection:
        cursor = connection.execute(
            "DELETE FROM applications WHERE id = ? AND user_id = ?",
            (application_id, user_id),
        )
    return cursor.rowcount > 0


def insert_document(record: dict[str, Any]) -> None:
    _insert("documents", record)


def list_documents(user_id: str) -> list[dict[str, Any]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT * FROM documents WHERE user_id = ? ORDER BY updated_at DESC",
            (user_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def get_document(document_id: str, user_id: str) -> dict[str, Any] | None:
    with _connect() as connection:
        row = connection.execute(
            "SELECT * FROM documents WHERE id = ? AND user_id = ?",
            (document_id, user_id),
        ).fetchone()
    return dict(row) if row is not None else None


def update_document(
    document_id: str, user_id: str, changes: dict[str, Any]
) -> dict[str, Any] | None:
    assignments = ", ".join(f"{column} = ?" for column in changes)
    with _connect() as connection:
        connection.execute(
            f"UPDATE documents SET {assignments} WHERE id = ? AND user_id = ?",
            (*changes.values(), document_id, user_id),
        )
    return get_document(document_id, user_id)


def delete_document(document_id: str, user_id: str) -> bool:
    with _connect() as connection:
        connection.execute(
            "DELETE FROM document_revisions WHERE document_id = ? AND user_id = ?",
            (document_id, user_id),
        )
        cursor = connection.execute(
            "DELETE FROM documents WHERE id = ? AND user_id = ?",
            (document_id, user_id),
        )
    return cursor.rowcount > 0


def insert_document_revision(record: dict[str, Any]) -> None:
    fields = (
        "id",
        "document_id",
        "user_id",
        "previous_content",
        "content",
        "reason",
        "created_at",
    )
    columns = ", ".join(fields)
    placeholders = ", ".join("?" for _ in fields)
    with _connect() as connection:
        connection.execute(
            f"INSERT INTO document_revisions ({columns}) VALUES ({placeholders})",
            tuple(record[field] for field in fields),
        )


def list_document_revisions(
    document_id: str, user_id: str
) -> list[dict[str, Any]]:
    with _connect() as connection:
        rows = connection.execute(
            """
            SELECT revisions.* FROM document_revisions AS revisions
            JOIN documents ON documents.id = revisions.document_id
            WHERE revisions.document_id = ? AND documents.user_id = ?
            ORDER BY revisions.created_at
            """,
            (document_id, user_id),
        ).fetchall()
    return [dict(row) for row in rows]


def insert_interview(record: dict[str, Any]) -> None:
    _insert("interviews", record)


def list_interviews(user_id: str) -> list[dict[str, Any]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT * FROM interviews WHERE user_id = ? ORDER BY created_at DESC",
            (user_id,),
        ).fetchall()
    return [record for row in rows if (record := _decode_row("interviews", row)) is not None]


def get_interview(interview_id: str, user_id: str) -> dict[str, Any] | None:
    with _connect() as connection:
        row = connection.execute(
            "SELECT * FROM interviews WHERE id = ? AND user_id = ?",
            (interview_id, user_id),
        ).fetchone()
    return _decode_row("interviews", row)


def update_interview(
    interview_id: str, user_id: str, changes: dict[str, Any]
) -> dict[str, Any] | None:
    assignments = ", ".join(f"{column} = ?" for column in changes)
    values = tuple(
        json.dumps(value, ensure_ascii=False) if column in _JSON_FIELDS else value
        for column, value in changes.items()
    )
    with _connect() as connection:
        connection.execute(
            f"UPDATE interviews SET {assignments} WHERE id = ? AND user_id = ?",
            (*values, interview_id, user_id),
        )
    return get_interview(interview_id, user_id)


def delete_interview(interview_id: str, user_id: str) -> bool:
    with _connect() as connection:
        cursor = connection.execute(
            "DELETE FROM interviews WHERE id = ? AND user_id = ?",
            (interview_id, user_id),
        )
    return cursor.rowcount > 0

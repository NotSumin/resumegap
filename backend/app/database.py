"""SQLite persistence for resumes and job postings."""

import json
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator


_TABLE_FIELDS = {
    "resumes": ("id", "name", "summary", "skills"),
    "jobs": ("id", "company", "title", "description", "required_skills"),
}
_JSON_FIELDS = {"skills", "required_skills"}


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
                skills TEXT NOT NULL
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
                required_skills TEXT NOT NULL
            )
            """
        )


def _encode_values(table: str, record: dict[str, Any]) -> tuple[Any, ...]:
    fields = _TABLE_FIELDS[table]
    return tuple(
        json.dumps(record[field], ensure_ascii=False)
        if field in _JSON_FIELDS
        else record[field]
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


def _list(table: str) -> list[dict[str, Any]]:
    with _connect() as connection:
        rows = connection.execute(f"SELECT * FROM {table} ORDER BY rowid").fetchall()
    return [record for row in rows if (record := _decode_row(table, row)) is not None]


def _get(table: str, record_id: str) -> dict[str, Any] | None:
    with _connect() as connection:
        row = connection.execute(
            f"SELECT * FROM {table} WHERE id = ?", (record_id,)
        ).fetchone()
    return _decode_row(table, row)


def insert_resume(record: dict[str, Any]) -> None:
    _insert("resumes", record)


def list_resumes() -> list[dict[str, Any]]:
    return _list("resumes")


def get_resume(resume_id: str) -> dict[str, Any] | None:
    return _get("resumes", resume_id)


def insert_job(record: dict[str, Any]) -> None:
    _insert("jobs", record)


def list_jobs() -> list[dict[str, Any]]:
    return _list("jobs")


def get_job(job_id: str) -> dict[str, Any] | None:
    return _get("jobs", job_id)

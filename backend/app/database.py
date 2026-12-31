"""SQLite persistence for resumes and job postings."""

import json
import logging
import os
import re
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator
from uuid import uuid4

try:
    import libsql
except ModuleNotFoundError as error:
    if error.name != "libsql":
        raise
    libsql = None


logger = logging.getLogger(__name__)


_TABLE_FIELDS = {
    "resumes": (
        "id",
        "name",
        "headline",
        "summary",
        "content",
        "skills",
        "sections",
        "photo",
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
    "users": (
        "id",
        "email",
        "name",
        "username",
        "phone",
        "location",
        "birth_date",
        "photo_url",
        "password_hash",
        "created_at",
    ),
    "sessions": ("token_hash", "user_id", "expires_at"),
    "recovery_tokens": (
        "token_hash", "user_id", "purpose", "expires_at", "created_at", "used_at",
    ),
    "recovery_attempts": ("id", "user_id", "purpose", "created_at"),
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
        "cover_letter_title",
        "cover_letter_group_id",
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
        "completed",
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
_TRASHABLE_TABLES = {"resumes", "jobs", "documents", "analyses", "interviews"}


def _database_path() -> Path:
    configured_path = os.getenv("RESUMEGAP_DB_PATH") or os.getenv("DATABASE_PATH")
    if configured_path:
        return Path(configured_path).expanduser().resolve()
    return Path(__file__).resolve().parents[1] / "resumegap.sqlite3"


def _libsq_url() -> str | None:
    return os.getenv("DATABASE_URL") or os.getenv("TURSO_DATABASE_URL")


def _libsq_auth_token() -> str | None:
    token = os.getenv("TURSO_AUTH_TOKEN") or os.getenv("LIBSQL_AUTH_TOKEN")
    return token.strip() if token else ""


class _LibsqlRow:
    """Tuple-like row with dict-style column access, mirroring sqlite3.Row."""

    def __init__(self, columns, values):
        self._columns = list(columns)
        self._values = list(values)

    def __getitem__(self, key):
        if isinstance(key, int):
            return self._values[key]
        return self._values[self._columns.index(key)]

    def __len__(self):
        return len(self._values)

    def keys(self):
        return list(self._columns)

    def asdict(self):
        return dict(zip(self._columns, self._values))

    def __iter__(self):
        return iter(self._values)

    def __repr__(self):
        return f"_LibsqlRow({self.asdict()!r})"


class _LibsqlCursor:
    def __init__(self, cursor):
        self._cursor = cursor
        self.columns = [d[0] for d in (cursor.description or [])]
        self.rowcount = cursor.rowcount

    def fetchone(self):
        row = self._cursor.fetchone()
        if row is None:
            return None
        return _LibsqlRow(self.columns, row)

    def fetchall(self):
        return [_LibsqlRow(self.columns, row) for row in self._cursor.fetchall()]

    def __iter__(self):
        return self

    def __next__(self):
        row = self.fetchone()
        if row is None:
            raise StopIteration
        return row


class _LibsqlConnection:
    def __init__(self, connection):
        self._connection = connection

    def execute(self, sql, params=()):
        cursor = self._connection.execute(sql, list(params) if params else None)
        return _LibsqlCursor(cursor)

    def commit(self):
        self._connection.commit()

    def rollback(self):
        self._connection.rollback()

    def close(self):
        self._connection.close()


@contextmanager
def _connect() -> Iterator[Any]:
    url = _libsq_url()
    if url and url.startswith("libsql://"):
        if libsql is None:
            raise RuntimeError(
                "Turso storage is configured, but the libsql package is missing. "
                "Install backend/requirements.txt before starting the API."
            )
        connection = libsql.connect(url, auth_token=_libsq_auth_token())
        connection = _LibsqlConnection(connection)
        try:
            yield connection
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()
        return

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


_TABLE_DDL = (
    """
    CREATE TABLE IF NOT EXISTS resumes (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        headline TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL,
        content TEXT NOT NULL DEFAULT '',
        skills TEXT NOT NULL,
        photo TEXT NOT NULL DEFAULT '',
        sections TEXT NOT NULL DEFAULT '{}',
        owner_id TEXT
    )
    """,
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
    """,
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
    """,
    """
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        name TEXT NOT NULL,
        username TEXT COLLATE NOCASE,
        phone TEXT,
        location TEXT,
        birth_date TEXT,
        photo_url TEXT,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS recovery_tokens (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        purpose TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        used_at TEXT
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS recovery_attempts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        purpose TEXT NOT NULL,
        created_at TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        expires_at TEXT NOT NULL
    )
    """,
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
    """,
    """
    CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        cover_letter_title TEXT NOT NULL DEFAULT '',
        cover_letter_group_id TEXT NOT NULL DEFAULT '',
        original_content TEXT NOT NULL,
        content TEXT NOT NULL,
        revision_reason TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    )
    """,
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
    """,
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
        completed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS trash (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        resource TEXT NOT NULL,
        record_id TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        deleted_at TEXT NOT NULL
    )
    """,
)


def _split_column_defs(definition: str) -> list[str]:
    start = definition.index("(")
    depth = 0
    end = None
    for index in range(start, len(definition)):
        char = definition[index]
        if char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
            if depth == 0:
                end = index
                break
    body = definition[start + 1 : end]
    parts: list[str] = []
    current: list[str] = []
    depth = 0
    for char in body:
        if char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
        if char == "," and depth == 0:
            parts.append("".join(current))
            current = []
        else:
            current.append(char)
    if current:
        parts.append("".join(current))
    return [part.strip() for part in parts if part.strip()]


_TABLE_CONSTRAINT = re.compile(
    r"^(PRIMARY\s+KEY|UNIQUE|CHECK|FOREIGN\s+KEY|CONSTRAINT)\b", re.IGNORECASE
)


def _ddl_columns(definition: str) -> list[tuple[str, str]]:
    columns: list[tuple[str, str]] = []
    for part in _split_column_defs(definition):
        if _TABLE_CONSTRAINT.match(part):
            continue
        match = re.match(r"([^\s]+)\s+(.*)", part, re.DOTALL)
        if match:
            columns.append((match.group(1), match.group(2).strip()))
    return columns


def _add_column_declaration(declaration: str) -> str:
    cleaned = re.sub(r"\bPRIMARY\s+KEY\b", "", declaration, flags=re.IGNORECASE)
    cleaned = re.sub(r"\bUNIQUE\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"COLLATE\s+\S+", "", cleaned, flags=re.IGNORECASE)
    cleaned = " ".join(cleaned.split())
    if (
        re.search(r"\bNOT\s+NULL\b", cleaned, re.IGNORECASE)
        and not re.search(r"\bDEFAULT\b", cleaned, re.IGNORECASE)
    ):
        # SQLite cannot add a NOT NULL column without a default; backfill a
        # type-appropriate neutral value on legacy databases that lack it.
        cleaned += " DEFAULT 0" if re.search(r"\bINTEGER\b", cleaned, re.IGNORECASE) else " DEFAULT ''"
    return cleaned


def _ensure_table_columns(connection: sqlite3.Connection, definition: str) -> list[str]:
    table_match = re.search(
        r"CREATE TABLE IF NOT EXISTS\s+(\w+)", definition, re.IGNORECASE
    )
    if table_match is None:
        return []
    table = table_match.group(1)
    existing = {row["name"] for row in connection.execute(f"PRAGMA table_info({table})")}
    added: list[str] = []
    for name, declaration in _ddl_columns(definition):
        if name in existing:
            continue
        try:
            connection.execute(
                f"ALTER TABLE {table} ADD COLUMN {name} {_add_column_declaration(declaration)}"
            )
            added.append(f"{table}.{name}")
        except sqlite3.OperationalError as exc:
            if "duplicate column" in str(exc).lower():
                continue
            raise
    return added


def _verify_schema() -> None:
    missing: list[str] = []
    with _connect() as connection:
        for table, fields in _TABLE_FIELDS.items():
            existing = {
                row["name"] for row in connection.execute(f"PRAGMA table_info({table})")
            }
            for field in fields:
                if field not in existing:
                    missing.append(f"{table}.{field}")
    if missing:
        logger.error("Database schema is missing expected columns: %s", ", ".join(missing))


def initialize_database() -> None:
    """Create missing tables/columns on every startup (idempotent and additive).

    Safe to run on every deploy: existing rows are preserved because schema
    changes only add new tables/columns, never rewrite data. Any column added
    to a table in _TABLE_DDL is applied to existing databases on the next
    start, and anything still missing is logged as an error. Logs what was
    migrated so deployments are easy to audit.
    """
    added: list[str] = []
    with _connect() as connection:
        for definition in _TABLE_DDL:
            connection.execute(definition)
        for definition in _TABLE_DDL:
            added.extend(_ensure_table_columns(connection, definition))
        connection.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username) WHERE username IS NOT NULL"
        )
    if added:
        logger.warning(
            "Database schema migrated: added %d column(s): %s",
            len(added),
            ", ".join(added),
        )
    else:
        logger.info("Database schema already up to date: %s", _database_path())
    _verify_schema()


def move_to_trash(resource: str, record_id: str, owner_id: str) -> bool:
    if resource not in _TRASHABLE_TABLES:
        return False
    owner_column = "owner_id" if resource in {"resumes", "jobs", "analyses"} else "user_id"
    trash_id = str(uuid4())
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as connection:
        row = connection.execute(
            f"SELECT * FROM {resource} WHERE id = ? AND {owner_column} = ?",
            (record_id, owner_id),
        ).fetchone()
        record = _decode_row(resource, row)
        if record is None:
            return False
        connection.execute(
            "INSERT INTO trash (id, owner_id, resource, record_id, payload_json, deleted_at) VALUES (?, ?, ?, ?, ?, ?)",
            (trash_id, owner_id, resource, record_id, json.dumps(record, ensure_ascii=False), now),
        )
        connection.execute(
            f"DELETE FROM {resource} WHERE id = ? AND {owner_column} = ?",
            (record_id, owner_id),
        )
    return True


def list_trash(owner_id: str) -> list[dict[str, Any]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT * FROM trash WHERE owner_id = ? ORDER BY deleted_at DESC",
            (owner_id,),
        ).fetchall()
    return [
        {
            "id": row["id"],
            "resource": row["resource"],
            "record_id": row["record_id"],
            "record": json.loads(row["payload_json"]),
            "deleted_at": row["deleted_at"],
        }
        for row in rows
    ]


def restore_from_trash(trash_id: str, owner_id: str) -> bool:
    with _connect() as connection:
        row = connection.execute(
            "SELECT * FROM trash WHERE id = ? AND owner_id = ?",
            (trash_id, owner_id),
        ).fetchone()
        if row is None:
            return False
        resource = row["resource"]
        if resource not in _TRASHABLE_TABLES:
            return False
        record = json.loads(row["payload_json"])
        fields = _TABLE_FIELDS[resource]
        connection.execute(
            f"INSERT INTO {resource} ({', '.join(fields)}) VALUES ({', '.join('?' for _ in fields)})",
            _encode_values(resource, record),
        )
        connection.execute("DELETE FROM trash WHERE id = ? AND owner_id = ?", (trash_id, owner_id))
    return True


def permanently_delete_from_trash(trash_id: str, owner_id: str) -> bool:
    with _connect() as connection:
        row = connection.execute(
            "SELECT resource, record_id FROM trash WHERE id = ? AND owner_id = ?",
            (trash_id, owner_id),
        ).fetchone()
        if row is None:
            return False
        if row["resource"] == "documents":
            connection.execute(
                "DELETE FROM document_revisions WHERE document_id = ? AND user_id = ?",
                (row["record_id"], owner_id),
            )
        connection.execute("DELETE FROM trash WHERE id = ? AND owner_id = ?", (trash_id, owner_id))
    return True


def _encode_values(table: str, record: dict[str, Any]) -> tuple[Any, ...]:
    fields = _TABLE_FIELDS[table]
    return tuple(
        json.dumps(
            record.get(field, {} if field == "sections" else []), ensure_ascii=False
        )
        if field in _JSON_FIELDS
        else record.get(
            field,
            ""
            if field in {"cover_letter_title", "cover_letter_group_id", "photo"}
            else False
            if field == "completed"
            else None,
        )
        for field in fields
    )


def _decode_row(table: str, row: sqlite3.Row | None) -> dict[str, Any] | None:
    if row is None:
        return None
    record = dict(row)
    for field in _JSON_FIELDS.intersection(_TABLE_FIELDS[table]):
        record[field] = json.loads(record[field])
    if table == "interviews":
        record["completed"] = bool(record.get("completed", False))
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
    record.setdefault("headline", "")
    record.setdefault("content", "")
    record["owner_id"] = owner_id
    _insert("resumes", record)


def list_resumes(owner_id: str | None = None) -> list[dict[str, Any]]:
    return _list("resumes", owner_id)


def get_resume(
    resume_id: str, owner_id: str | None = None
) -> dict[str, Any] | None:
    return _get("resumes", resume_id, owner_id)


def update_resume(
    resume_id: str, owner_id: str | None, changes: dict[str, Any]
) -> dict[str, Any] | None:
    allowed_fields = {"name", "headline", "summary", "content", "skills", "sections", "photo"}
    if not changes or not changes.keys() <= allowed_fields:
        return None
    assignments = ", ".join(f"{column} = ?" for column in changes)
    values = tuple(
        json.dumps(value, ensure_ascii=False) if field in _JSON_FIELDS else value
        for field, value in changes.items()
    )
    with _connect() as connection:
        connection.execute(
            f"UPDATE resumes SET {assignments} WHERE id = ? AND owner_id IS ?",
            (*values, resume_id, owner_id),
        )
    return get_resume(resume_id, owner_id)


def delete_resume(resume_id: str, owner_id: str) -> bool:
    return move_to_trash("resumes", resume_id, owner_id)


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


def delete_job(job_id: str, owner_id: str) -> bool:
    return move_to_trash("jobs", job_id, owner_id)


def insert_analysis(record: dict[str, Any], owner_id: str | None = None) -> None:
    record["owner_id"] = owner_id
    _insert("analyses", record)


def list_analyses(owner_id: str | None = None) -> list[dict[str, Any]]:
    # Show the most recently created analyses first in the member workspace.
    return list(reversed(_list("analyses", owner_id)))


def get_analysis(
    analysis_id: str, owner_id: str | None = None
) -> dict[str, Any] | None:
    return _get("analyses", analysis_id, owner_id)


def delete_analysis(analysis_id: str, owner_id: str) -> bool:
    return move_to_trash("analyses", analysis_id, owner_id)


def create_user(record: dict[str, Any]) -> None:
    for field in ("phone", "location", "birth_date", "photo_url"):
        record.setdefault(field, None)
    _insert("users", record)


def update_user_profile(user_id: str, changes: dict[str, Any]) -> dict[str, Any] | None:
    allowed_fields = {"name", "phone", "location", "birth_date", "photo_url"}
    if not changes or not changes.keys() <= allowed_fields:
        return None
    assignments = ", ".join(f"{column} = ?" for column in changes)
    with _connect() as connection:
        connection.execute(
            f"UPDATE users SET {assignments} WHERE id = ?",
            (*changes.values(), user_id),
        )
    return get_user(user_id)


def get_user_by_email(email: str) -> dict[str, Any] | None:
    with _connect() as connection:
        row = connection.execute(
            "SELECT * FROM users WHERE email = ? COLLATE NOCASE", (email,)
        ).fetchone()
    return dict(row) if row is not None else None


def get_user_by_username(username: str) -> dict[str, Any] | None:
    with _connect() as connection:
        row = connection.execute(
            "SELECT * FROM users WHERE username = ? COLLATE NOCASE", (username,)
        ).fetchone()
    return dict(row) if row is not None else None


def get_user_by_identifier(identifier: str) -> dict[str, Any] | None:
    return get_user_by_email(identifier) or get_user_by_username(identifier)


def get_user(user_id: str) -> dict[str, Any] | None:
    with _connect() as connection:
        row = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return dict(row) if row is not None else None


def create_session(token_hash: str, user_id: str, expires_at: str) -> None:
    _insert("sessions", {"token_hash": token_hash, "user_id": user_id, "expires_at": expires_at})


def record_recovery_attempt(user_id: str, purpose: str, created_at: str) -> None:
    from uuid import uuid4

    _insert("recovery_attempts", {
        "id": str(uuid4()), "user_id": user_id, "purpose": purpose, "created_at": created_at,
    })


def count_recent_recovery_attempts(user_id: str, purpose: str, since: str) -> int:
    with _connect() as connection:
        row = connection.execute(
            "SELECT COUNT(*) AS count FROM recovery_attempts WHERE user_id = ? AND purpose = ? AND created_at >= ?",
            (user_id, purpose, since),
        ).fetchone()
    return int(row["count"])


def create_recovery_token(record: dict[str, Any]) -> None:
    _insert("recovery_tokens", record)


def delete_recovery_token(token_hash: str) -> None:
    with _connect() as connection:
        connection.execute("DELETE FROM recovery_tokens WHERE token_hash = ?", (token_hash,))


def consume_password_reset_token(
    token_hash: str, now: str, password_hash: str
) -> str | None:
    with _connect() as connection:
        row = connection.execute(
            "SELECT user_id FROM recovery_tokens WHERE token_hash = ? AND purpose = 'password_reset' AND used_at IS NULL AND expires_at > ?",
            (token_hash, now),
        ).fetchone()
        if row is None:
            return None
        user_id = row["user_id"]
        connection.execute("UPDATE users SET password_hash = ? WHERE id = ?", (password_hash, user_id))
        connection.execute("UPDATE recovery_tokens SET used_at = ? WHERE token_hash = ?", (now, token_hash))
        connection.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
    return user_id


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
    return move_to_trash("documents", document_id, user_id)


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
    return move_to_trash("interviews", interview_id, user_id)


def public_analyzed_company_names() -> list[str]:
    """Return companies with a parsed posting or at least one resume match."""
    with _connect() as connection:
        rows = connection.execute(
            """
            SELECT DISTINCT LOWER(TRIM(jobs.company)) AS company
            FROM jobs
            WHERE TRIM(jobs.company) <> ''
              AND (
                jobs.source_checked_at IS NOT NULL
                OR jobs.company_info_checked_at IS NOT NULL
                OR EXISTS (SELECT 1 FROM analyses WHERE analyses.job_id = jobs.id)
              )
            """
        ).fetchall()
    return [str(row["company"]) for row in rows if row["company"]]


def public_usage_stats() -> dict[str, int]:
    """Return aggregate counts only; no account or document data is exposed."""
    tables = {
        "resumes": "resumes",
        "jobs": "jobs",
        "analyses": "analyses",
        "documents": "documents",
    }
    with _connect() as connection:
        stats = {
            key: int(connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0])
            for key, table in tables.items()
        }
        stats["interviews"] = int(
            connection.execute("SELECT COUNT(*) FROM interviews WHERE completed = 1").fetchone()[0]
        )
        stats["cover_letters"] = int(
            connection.execute(
                "SELECT COUNT(*) FROM documents WHERE TRIM(title) LIKE '자소서:%' OR TRIM(title) LIKE '자기소개서:%'"
            ).fetchone()[0]
        )
    stats["companies"] = len(public_analyzed_company_names())
    return stats

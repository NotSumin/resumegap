"""Ephemeral per-browser data for guests; cleared when the API process restarts."""

from copy import deepcopy
from threading import RLock
from time import monotonic
from typing import Any

_lock = RLock()
_records: dict[str, dict[str, dict[str, dict[str, Any]]]] = {
    "resumes": {},
    "jobs": {},
    "analyses": {},
    "applications": {},
    "documents": {},
    "document_revisions": {},
    "interviews": {},
    "visits": {},
}
_last_seen: dict[str, float] = {}
_last_cleanup = 0.0


def touch(session_id: str) -> None:
    global _last_cleanup
    now = monotonic()
    with _lock:
        _last_seen[session_id] = now
        if now - _last_cleanup < 600:
            return
        expired = {key for key, seen in _last_seen.items() if now - seen > 86_400}
        for collection in _records.values():
            for key in expired:
                collection.pop(key, None)
        for key in expired:
            _last_seen.pop(key, None)
        _last_cleanup = now


def insert(collection: str, session_id: str, record: dict[str, Any]) -> None:
    with _lock:
        _records[collection].setdefault(session_id, {})[record["id"]] = deepcopy(record)


def list_records(collection: str, session_id: str) -> list[dict[str, Any]]:
    with _lock:
        records = _records[collection].get(session_id, {})
        return [deepcopy(record) for record in records.values()]


def get(collection: str, session_id: str, record_id: str) -> dict[str, Any] | None:
    with _lock:
        record = _records[collection].get(session_id, {}).get(record_id)
        return deepcopy(record) if record is not None else None


def update(
    collection: str,
    session_id: str,
    record_id: str,
    changes: dict[str, Any],
) -> dict[str, Any] | None:
    with _lock:
        record = _records[collection].get(session_id, {}).get(record_id)
        if record is None:
            return None
        record.update(deepcopy(changes))
        return deepcopy(record)


def delete(collection: str, session_id: str, record_id: str) -> bool:
    with _lock:
        records = _records[collection].get(session_id, {})
        return records.pop(record_id, None) is not None

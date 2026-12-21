"""Test configuration: isolated temp database and FastAPI test client."""

import os
import sys
import tempfile
from pathlib import Path

import pytest

# Ensure the backend package (`app`) is importable when tests run from
# backend/tests.
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Point every DB connection at an isolated SQLite file so the real
# backend/resumegap.sqlite3 is never touched by tests.
os.environ["RESUMEGAP_DB_PATH"] = str(Path(tempfile.gettempdir()) / "resumegap_pytest.sqlite3")

import app.database as database  # noqa: E402
from app.database import _TABLE_FIELDS  # noqa: E402
from app.main import app  # noqa: E402
from app import guest_store  # noqa: E402

from fastapi.testclient import TestClient  # noqa: E402


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def temp_db(tmp_path, monkeypatch):
    """Per-test isolated SQLite database path with schema initialized."""
    db = tmp_path / "test.sqlite3"
    monkeypatch.setenv("RESUMEGAP_DB_PATH", str(db))
    database.initialize_database()
    yield db


@pytest.fixture(autouse=True)
def _isolate_state():
    """Reset in-memory guest store and wipe DB tables between tests."""
    guest_store._records = {
        "resumes": {},
        "jobs": {},
        "analyses": {},
        "applications": {},
        "documents": {},
        "document_revisions": {},
        "interviews": {},
        "visits": {},
    }
    guest_store._last_seen = {}
    with database._connect() as conn:
        for table in [*_TABLE_FIELDS, "document_revisions", "trash"]:
            try:
                conn.execute(f"DELETE FROM {table}")
            except Exception:
                pass
    yield

"""Unit tests for the in-memory guest store."""

from uuid import uuid4

from app import guest_store


def _record(name: str, **fields):
    return {"id": str(uuid4()), "name": name, **fields}


def test_insert_list_get_update_delete():
    session_id = "session-1"
    alice = _record("Alice")
    bob = _record("Bob")
    guest_store.insert("resumes", session_id, alice)
    guest_store.insert("resumes", session_id, bob)

    records = guest_store.list_records("resumes", session_id)
    assert len(records) == 2
    assert {r["name"] for r in records} == {"Alice", "Bob"}

    record_id = alice["id"]
    record = guest_store.get("resumes", session_id, record_id)
    assert record["name"] == "Alice"

    updated = guest_store.update("resumes", session_id, record_id, {"name": "Alicia"})
    assert updated["name"] == "Alicia"
    assert guest_store.get("resumes", session_id, record_id)["name"] == "Alicia"

    assert guest_store.delete("resumes", session_id, record_id) is True
    assert guest_store.get("resumes", session_id, record_id) is None
    assert guest_store.delete("resumes", session_id, "missing") is False


def test_sessions_are_isolated():
    guest_store.insert("jobs", "session-a", _record("A-company"))
    guest_store.insert("jobs", "session-b", _record("B-company"))

    assert len(guest_store.list_records("jobs", "session-a")) == 1
    assert len(guest_store.list_records("jobs", "session-b")) == 1
    b_id = guest_store.list_records("jobs", "session-b")[0]["id"]
    assert guest_store.get("jobs", "session-a", b_id) is None


def test_deepcopy_isolation():
    session_id = "session-1"
    guest_store.insert("resumes", session_id, _record("Alice", skills=["Python"]))
    record = guest_store.get(
        "resumes", session_id, guest_store.list_records("resumes", session_id)[0]["id"]
    )
    record["skills"].append("Java")
    again = guest_store.get("resumes", session_id, record["id"])
    assert again["skills"] == ["Python"]

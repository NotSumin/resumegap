"""Integration tests for the FastAPI HTTP layer (TestClient, temp DB)."""

from fastapi.testclient import TestClient

from app.main import app


def _resume_payload():
    return {
        "name": "홍길동",
        "headline": "백엔드 개발자",
        "summary": "요약입니다.",
        "content": "내용입니다.",
        "skills": ["Python", "FastAPI"],
        "sections": {},
    }


def test_health(client: TestClient):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_root(client: TestClient):
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_resume_crud_guest(client: TestClient):
    # Create
    response = client.post("/api/resumes", json=_resume_payload())
    assert response.status_code == 201, response.text
    body = response.json()
    resume_id = body["id"]
    assert body["name"] == "홍길동"

    # List
    response = client.get("/api/resumes")
    assert response.status_code == 200
    assert len(response.json()) == 1

    # Get
    response = client.get(f"/api/resumes/{resume_id}")
    assert response.status_code == 200
    assert response.json()["id"] == resume_id

    # Update
    response = client.patch(
        f"/api/resumes/{resume_id}", json={"headline": "시니어 백엔드 개발자"}
    )
    assert response.status_code == 200
    assert response.json()["headline"] == "시니어 백엔드 개발자"

    # Delete
    response = client.delete(f"/api/resumes/{resume_id}")
    assert response.status_code == 204

    # Gone
    response = client.get(f"/api/resumes/{resume_id}")
    assert response.status_code == 404


def test_resume_duplicate_detection_guest(client: TestClient):
    payload = _resume_payload()
    first = client.post("/api/resumes", json=payload)
    assert first.status_code == 201

    second = client.post("/api/resumes", json=payload)
    assert second.status_code == 200
    assert second.headers.get("X-Duplicate-Entry") == "true"
    assert second.json()["id"] == first.json()["id"]


def test_resume_validation_guest(client: TestClient):
    response = client.post("/api/resumes", json={"name": ""})
    assert response.status_code == 422

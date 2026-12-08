from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from app import database, guest_store
from app.auth import get_optional_user
from app.schemas import (
    DocumentCreate,
    DocumentResponse,
    DocumentRevisionResponse,
    DocumentUpdate,
)

router = APIRouter(prefix="/documents", tags=["documents"])


class CoachingRequest(BaseModel):
    question: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=20_000)


class CoachingEdit(BaseModel):
    id: str
    type: str
    category: str
    before: str
    after: str
    reason: str
    applied: bool = False


class CoachingResponse(BaseModel):
    edits: list[CoachingEdit]
    notice: str


@router.post("/coach", response_model=CoachingResponse, summary="자소서 맞춤법·문장 코칭")
def coach_document(payload: CoachingRequest) -> CoachingResponse:
    text = payload.content
    rules = [
        ("역활", "역할", "맞춤법 교정", "‘역할’이 표준 표기입니다."),
        ("할수있습니다", "할 수 있습니다", "띄어쓰기 교정", "의존 명사 ‘수’는 띄어 씁니다."),
        ("할수있도록", "할 수 있도록", "띄어쓰기 교정", "의존 명사 ‘수’는 띄어 씁니다."),
        ("되어졌", "되었습니다", "문장 다듬기", "불필요한 피동 표현을 간결하게 다듬을 수 있습니다."),
    ]
    edits: list[CoachingEdit] = []
    for before, after, category, reason in rules:
        if before in text:
            edits.append(CoachingEdit(id=f"rule-{len(edits) + 1}", type="replace", category=category, before=before, after=after, reason=reason))
    return CoachingResponse(edits=edits, notice="기본 표기 규칙으로 확인한 제안입니다. 문맥과 실제 경험을 확인한 뒤 적용해 주세요.")


@router.post(
    "",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="자소서 초안 저장",
)
def create_document(
    payload: DocumentCreate,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> DocumentResponse:
    guest_id = request.state.guest_id
    now = datetime.now(timezone.utc).isoformat()
    record = {
        "id": str(uuid4()),
        "user_id": user["id"] if user else f"guest:{guest_id}",
        "title": payload.title,
        "original_content": payload.original_content or payload.content,
        "content": payload.content,
        "revision_reason": payload.revision_reason,
        "created_at": now,
        "updated_at": now,
    }
    if user:
        database.insert_document(record)
    else:
        guest_store.insert("documents", guest_id, record)
    return DocumentResponse.model_validate(record)


@router.get("", response_model=list[DocumentResponse], summary="자소서 초안 목록")
def list_documents(
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> list[DocumentResponse]:
    records = (
        database.list_documents(user["id"])
        if user
        else guest_store.list_records("documents", request.state.guest_id)
    )
    return [DocumentResponse.model_validate(record) for record in records]


@router.get("/{document_id}", response_model=DocumentResponse, summary="자소서 초안 조회")
def get_document(
    document_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> DocumentResponse:
    record = (
        database.get_document(document_id, user["id"])
        if user
        else guest_store.get("documents", request.state.guest_id, document_id)
    )
    if record is None:
        raise HTTPException(status_code=404, detail="자소서 초안을 찾을 수 없습니다.")
    return DocumentResponse.model_validate(record)


@router.patch(
    "/{document_id}",
    response_model=DocumentResponse,
    summary="자소서 초안 수정",
)
def update_document(
    document_id: str,
    payload: DocumentUpdate,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> DocumentResponse:
    guest_id = request.state.guest_id
    current = (
        database.get_document(document_id, user["id"])
        if user
        else guest_store.get("documents", guest_id, document_id)
    )
    if current is None:
        raise HTTPException(status_code=404, detail="자소서 초안을 찾을 수 없습니다.")
    changes = payload.model_dump(mode="json", exclude_unset=True)
    if "content" in changes and changes["content"] != current["content"]:
        revision = {
            "id": str(uuid4()),
            "document_id": document_id,
            "user_id": user["id"] if user else f"guest:{guest_id}",
            "previous_content": current["content"],
            "content": changes["content"],
            "reason": changes.get("revision_reason", current["revision_reason"]),
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        if user:
            database.insert_document_revision(revision)
        else:
            guest_store.insert("document_revisions", guest_id, revision)
    changes["updated_at"] = datetime.now(timezone.utc).isoformat()
    record = (
        database.update_document(document_id, user["id"], changes)
        if user
        else guest_store.update("documents", guest_id, document_id, changes)
    )
    return DocumentResponse.model_validate(record)


@router.get(
    "/{document_id}/revisions",
    response_model=list[DocumentRevisionResponse],
    summary="자소서 수정 이력 조회",
)
def list_document_revisions(
    document_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> list[DocumentRevisionResponse]:
    guest_id = request.state.guest_id
    document = (
        database.get_document(document_id, user["id"])
        if user
        else guest_store.get("documents", guest_id, document_id)
    )
    if document is None:
        raise HTTPException(status_code=404, detail="자소서 초안을 찾을 수 없습니다.")
    records = (
        database.list_document_revisions(document_id, user["id"])
        if user
        else [
            record
            for record in guest_store.list_records("document_revisions", guest_id)
            if record["document_id"] == document_id
        ]
    )
    return [DocumentRevisionResponse.model_validate(record) for record in records]


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> Response:
    deleted = (
        database.delete_document(document_id, user["id"])
        if user
        else guest_store.delete("documents", request.state.guest_id, document_id)
    )
    if not deleted:
        raise HTTPException(status_code=404, detail="자소서 초안을 찾을 수 없습니다.")
    if not user:
        for revision in guest_store.list_records(
            "document_revisions", request.state.guest_id
        ):
            if revision["document_id"] == document_id:
                guest_store.delete(
                    "document_revisions", request.state.guest_id, revision["id"]
                )
    return Response(status_code=status.HTTP_204_NO_CONTENT)

import re
import unicodedata
from collections import Counter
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
import logging

router = APIRouter(prefix="/documents", tags=["documents"])
logger = logging.getLogger(__name__)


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


class CoverLetterTitleSection(BaseModel):
    title: str = Field(default="", max_length=200)
    content: str = Field(default="", max_length=20_000)


class CoverLetterTitleRequest(BaseModel):
    name: str = Field(default="지원자", max_length=100)
    position: str = Field(default="", max_length=150)
    headline: str = Field(default="", max_length=200)
    sections: list[CoverLetterTitleSection] = Field(default_factory=list, max_length=30)


class CoverLetterTitleResponse(BaseModel):
    suggestions: list[str]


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


@router.post("/suggest-title", response_model=CoverLetterTitleResponse, summary="자기소개서 타이틀 추천")
def suggest_cover_letter_titles(payload: CoverLetterTitleRequest) -> CoverLetterTitleResponse:
    position = payload.position.strip() or payload.headline.strip() or "지원 직무"
    candidate = payload.name.strip() or "지원자"
    filled = [section for section in payload.sections if section.content.strip()]

    particles = ("에서는", "에서", "으로", "부터", "까지", "을", "를", "이", "가", "은", "는", "의", "에", "로", "와", "과", "도")
    stopwords = {
        "입니다", "합니다", "있습니다", "되었습니다", "했습니다", "그리고", "또한",
        "저는", "제가", "저의", "있는", "하는", "자기소개서", "자소서",
    }
    counts: Counter[str] = Counter()
    for token in re.findall(r"[가-힣A-Za-z0-9]{2,}", " ".join(section.content for section in filled)):
        keyword = token
        for particle in particles:
            if keyword.endswith(particle) and len(keyword) - len(particle) >= 2:
                keyword = keyword[: -len(particle)]
                break
        if keyword and not keyword.isdigit() and keyword not in stopwords:
            counts[keyword[:20]] += 1
    skills = [word for word, _ in counts.most_common(2)]

    tech_pair = " · ".join(skills[:2]) if len(skills) >= 2 else (skills[0] if skills else f"{position} 핵심 역량")
    main_skill = skills[0] if skills else position
    exp_snippet = ""
    for section in filled:
        text = section.content.strip()
        if text:
            exp_snippet = re.split(r"[.!?。？！]", text, maxsplit=1)[0].strip()[:40].strip()
            break
    if not exp_snippet:
        exp_snippet = f"{position} 프로젝트"

    suggestions = [
        f"{tech_pair} 기반 {exp_snippet} 경험을 담은 자기소개서"[:200],
        f"{main_skill} 역량과 데이터 기반 문제 해결 능력을 갖춘 {candidate}의 자기소개서"[:200],
        f"{position} 실무 역량과 협업 실행력으로 성과를 만드는 {candidate}의 자기소개서"[:200],
    ]
    return CoverLetterTitleResponse(suggestions=list(dict.fromkeys(suggestions))[:3])


@router.post(
    "",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="자소서 초안 저장",
)
def create_document(
    payload: DocumentCreate,
    request: Request,
    response: Response,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> DocumentResponse:
    guest_id = request.state.guest_id

    def normalize(value: object) -> str:
        return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", str(value or ""))).strip().casefold()

    title = normalize(re.sub(r"^(?:자소서|자기소개서)[:：]\s*", "", payload.title, flags=re.IGNORECASE))
    content = normalize(payload.content)
    company = normalize(payload.cover_letter_title)
    group_id = normalize(payload.cover_letter_group_id)
    records = database.list_documents(user["id"]) if user else guest_store.list_records("documents", guest_id)
    for existing in records:
        existing_title = normalize(re.sub(r"^(?:자소서|자기소개서)[:：]\s*", "", existing.get("title", ""), flags=re.IGNORECASE))
        existing_company = normalize(existing.get("cover_letter_title"))
        existing_group = normalize(existing.get("cover_letter_group_id"))
        same_application = company == existing_company if company else bool(group_id and group_id == existing_group)
        if same_application and title == existing_title and content == normalize(existing.get("content")):
            response.status_code = status.HTTP_200_OK
            response.headers["X-Duplicate-Entry"] = "true"
            return DocumentResponse.model_validate(existing)

    now = datetime.now(timezone.utc).isoformat()
    record = {
        "id": str(uuid4()),
        "user_id": user["id"] if user else f"guest:{guest_id}",
        "title": payload.title,
        "cover_letter_title": payload.cover_letter_title,
        "cover_letter_group_id": payload.cover_letter_group_id,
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
        logger.warning("Document not found: id=%s user=%s", document_id, user["id"] if user else "guest")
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
        logger.warning("Document not found for update: id=%s user=%s", document_id, user["id"] if user else "guest")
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
        logger.warning("Document not found for revisions: id=%s user=%s", document_id, user["id"] if user else "guest")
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
        logger.warning("Document not found for deletion: id=%s user=%s", document_id, user["id"] if user else "guest")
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

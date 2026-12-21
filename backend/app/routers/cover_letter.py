from fastapi import APIRouter, File, Form, HTTPException, UploadFile
import logging

from app.schemas import (
    CoverLetterParseResponse,
    CoverLetterProofreadRequest,
    CoverLetterProofreadResponse,
)
from app.services.cover_letter import (
    MAX_FILE_BYTES,
    classify_cover_letter_text,
    extract_text_from_file,
    proofread_cover_letter_section,
)

router = APIRouter(prefix="/api/cover-letter", tags=["cover-letter"])
logger = logging.getLogger(__name__)


@router.post("/parse", response_model=CoverLetterParseResponse)
async def parse_cover_letter(
    file: UploadFile = File(...),
    use_ai: bool = Form(default=False),
) -> CoverLetterParseResponse:
    raw_bytes = await file.read(MAX_FILE_BYTES + 1)
    if len(raw_bytes) > MAX_FILE_BYTES:
        logger.warning("Cover letter file too large: %s", file.filename)
        raise HTTPException(status_code=413, detail="파일은 10MB 이하로 첨부해 주세요.")
    if not raw_bytes:
        logger.warning("Cover letter file is empty: %s", file.filename)
        raise HTTPException(status_code=400, detail="업로드된 파일이 비어 있습니다.")
    extracted_text = extract_text_from_file(file.filename or "", raw_bytes)
    return classify_cover_letter_text(extracted_text, use_ai=use_ai)


@router.post("/proofread", response_model=CoverLetterProofreadResponse)
async def proofread_cover_letter(
    payload: CoverLetterProofreadRequest,
) -> CoverLetterProofreadResponse:
    return proofread_cover_letter_section(
        section_key=payload.section_key,
        section_title=payload.section_title,
        content=payload.content,
        max_length=getattr(payload, "max_length", None),
    )

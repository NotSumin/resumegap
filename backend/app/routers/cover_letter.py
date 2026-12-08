from fastapi import APIRouter, File, HTTPException, UploadFile

from app.schemas import (
    CoverLetterParseResponse,
    CoverLetterProofreadRequest,
    CoverLetterProofreadResponse,
)
from app.services.cover_letter import (
    classify_cover_letter_text,
    extract_text_from_file,
    proofread_cover_letter_section,
)

router = APIRouter(prefix="/api/cover-letter", tags=["cover-letter"])


@router.post("/parse", response_model=CoverLetterParseResponse)
async def parse_cover_letter(file: UploadFile = File(...)) -> CoverLetterParseResponse:
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="업로드된 파일이 비어 있습니다.")
    extracted_text = extract_text_from_file(file.filename or "", raw_bytes)
    return classify_cover_letter_text(extracted_text)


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
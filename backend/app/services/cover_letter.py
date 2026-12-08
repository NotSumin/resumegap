import io
import json
import os
from typing import Any

from fastapi import HTTPException
from google import genai
from google.genai import types
from openpyxl import load_workbook
from docx import Document

from app.schemas import CoverLetterParseResponse, CoverLetterProofreadResponse

ALLOWED_EXTENSIONS = (".xlsx", ".docx", ".txt")
MAX_FILE_BYTES = 10 * 1024 * 1024  # 10MB


def extract_text_from_file(filename: str, raw_bytes: bytes) -> str:
    lower_name = filename.lower()
    if not lower_name.endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(
            status_code=400,
            detail="지원하지 않는 파일 형식입니다. (.xlsx, .docx, .txt만 가능)",
        )
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="빈 파일입니다.")
    if len(raw_bytes) > MAX_FILE_BYTES:
        raise HTTPException(status_code=400, detail="파일 크기가 제한(10MB)을 초과했습니다.")

    if lower_name.endswith(".txt"):
        for encoding in ("utf-8", "utf-8-sig", "cp949"):
            try:
                return raw_bytes.decode(encoding).strip()
            except UnicodeDecodeError:
                continue
        raise HTTPException(status_code=400, detail="TXT 파일 인코딩을 해석할 수 없습니다.")

    if lower_name.endswith(".docx"):
        doc = Document(io.BytesIO(raw_bytes))
        parts: list[str] = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                cells = [c.text.strip().replace("\n", " ") for c in row.cells if c.text.strip()]
                if cells:
                    parts.append(" | ".join(cells))
        return "\n".join(parts).strip()

    if lower_name.endswith(".xlsx"):
        wb = load_workbook(io.BytesIO(raw_bytes), data_only=True)
        parts = []
        for sheet in wb.worksheets:
            sheet_lines: list[str] = []
            for row in sheet.iter_rows(values_only=True):
                row_vals = [str(v).strip() for v in row if v is not None and str(v).strip()]
                if row_vals:
                    sheet_lines.append(" | ".join(row_vals))
            if sheet_lines:
                parts.append(f"[{sheet.title}]\n" + "\n".join(sheet_lines))
        return "\n\n".join(parts).strip()

    raise HTTPException(status_code=400, detail="처리할 수 없는 파일입니다.")


def _get_genai_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY 환경변수가 설정되지 않았습니다.")
    return genai.Client(api_key=api_key)


def _generate_structured_json(prompt: str, response_schema: Any) -> dict[str, Any]:
    client = _get_genai_client()
    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    response = client.models.generate_content(
        model=model_name,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=response_schema,
            temperature=0.2,
        ),
    )
    if not response.text:
        raise HTTPException(status_code=502, detail="LLM 응답이 비어 있습니다.")
    return json.loads(response.text)


def classify_cover_letter_text(extracted_text: str) -> CoverLetterParseResponse:
    if not extracted_text.strip():
        raise HTTPException(status_code=422, detail="파일에서 추출된 본문 텍스트가 없습니다.")

    prompt = f"""
다음은 자기소개서 파일에서 추출한 텍스트입니다.
원문의 사실관계나 문장을 임의로 창작·왜곡하지 말고, 내용을 다음 세 필수 항목으로 분류하세요.
1. motivation: 지원 동기
2. experience: 직무 경험 및 역량
3. growth: 성장과정

세 항목에 명확히 속하지 않거나 별도 문항인 내용은 extra_sections에 (title, content) 형태로 담으세요.
해당 항목에 맞는 내용이 없으면 빈 문자열("")로 두세요.

[추출된 원문]
{extracted_text}
""".strip()

    data = _generate_structured_json(prompt, CoverLetterParseResponse)
    return CoverLetterParseResponse(**data)


def proofread_cover_letter_section(
    section_key: str,
    section_title: str,
    content: str,
    max_length: int | None = None,
) -> CoverLetterProofreadResponse:
    limit_note = f"목표 글자 수 제한(공백 포함): {max_length}자 이내" if max_length else "별도 글자 수 제한 없음"
    prompt = f"""
당신은 한국어 자기소개서 교정 전문가입니다.
문항 [{section_title}]의 본문을 분석하여 '맞춤법', '띄어쓰기', '문장 표현' 관점에서 수정할 항목을 찾고,
원문의 경험·수치·사실관계를 유지하면서 자연스럽게 다듬은 polished_text를 작성하세요.
({limit_note})

각 correction 항목에는 category("맞춤법" | "띄어쓰기" | "문장 표현"), original, suggestion, reason을 포함하세요.

[원문]
{content}
""".strip()

    class LLMProofreadPayload(BaseModel):
        corrections: list[dict[str, str]]
        polished_text: str

    raw = _generate_structured_json(prompt, LLMProofreadPayload)
    polished = raw.get("polished_text", content).strip()
    with_spaces = len(polished)
    without_spaces = len("".join(polished.split()))
    within_limit = (with_spaces <= max_length) if max_length is not None else None

    return CoverLetterProofreadResponse(
        section_key=section_key,
        section_title=section_title,
        corrections=raw.get("corrections", []),
        polished_text=polished,
        char_count_with_spaces=with_spaces,
        char_count_without_spaces=without_spaces,
        is_within_limit=within_limit,
    )
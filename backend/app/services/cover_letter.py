import io
import json
import os
import re
from typing import Any, Literal

from docx import Document
from fastapi import HTTPException
from openai import OpenAI
from openpyxl import load_workbook
from pydantic import BaseModel

from app.config import get_openai_api_key
from app.schemas import CoverLetterParseResponse, CoverLetterProofreadResponse

ALLOWED_EXTENSIONS = (".xlsx", ".docx", ".txt")
MAX_FILE_BYTES = 10 * 1024 * 1024  # 10MB


class ProofreadCorrection(BaseModel):
    category: Literal["맞춤법", "띄어쓰기", "문장 표현"]
    original: str
    suggestion: str
    reason: str


class LLMProofreadPayload(BaseModel):
    corrections: list[ProofreadCorrection]
    polished_text: str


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
        parts: list[str] = []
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


def _get_openai_client() -> OpenAI:
    api_key = get_openai_api_key()
    if not api_key:
        raise HTTPException(status_code=500, detail="OPENAI_API_KEY가 없거나 올바르지 않습니다. backend/.env에 유효한 OpenAI API 키를 설정해 주세요.")
    # Keep coaching requests responsive when the provider stalls, while retaining
    # one retry for transient network failures.
    return OpenAI(
        api_key=api_key,
        timeout=float(os.getenv("OPENAI_COACHING_TIMEOUT_SECONDS", "35")),
        max_retries=1,
    )


def _generate_structured_json(prompt: str, response_schema: Any) -> dict[str, Any]:
    client = _get_openai_client()
    model_name = os.getenv("OPENAI_MODEL", "gpt-6-luna")
    response = client.responses.parse(
        model=model_name,
        reasoning={"effort": "low"},
        input=prompt,
        text_format=response_schema,
    )
    parsed_obj = response.output_parsed
    if parsed_obj is None:
        if not response.output_text:
            raise HTTPException(status_code=502, detail="LLM 응답이 비어 있습니다.")
        return json.loads(response.output_text)
    if isinstance(parsed_obj, BaseModel):
        return parsed_obj.model_dump()
    if isinstance(parsed_obj, dict):
        return parsed_obj
    return dict(parsed_obj)


APPLICANT_NAME_RE = re.compile(r"^\s*(?:지원\s*자\s*명?|성\s*명|이\s*름)\s*(?:[:：|]\s*|\s+)(\S.*)$")
APPLICANT_LABEL_ONLY_RE = re.compile(r"^\s*(?:지원\s*자\s*명?|성\s*명|이\s*름)\s*$")
_APPLICANT_NAME_PLACEHOLDERS = {"홍길동", "한글", "영문", "지원자", "성명", "이름"}


def _clean_applicant_name(raw: str) -> str:
    token = re.split(r"[\s(|]", raw.strip())[0].strip(" .,·-")
    if not (2 <= len(token) <= 30):
        return ""
    if re.search(r"[0-9.!?]", token) or token in _APPLICANT_NAME_PLACEHOLDERS:
        return ""
    return token


def _applicant_name_from_line(line: str) -> str:
    match = APPLICANT_NAME_RE.match(line)
    return _clean_applicant_name(match.group(1)) if match else ""


def _extract_applicant_name(extracted_text: str) -> str:
    pending_label = False
    scanned = 0
    for line in (part.strip() for part in extracted_text.splitlines()):
        if not line:
            continue
        scanned += 1
        if scanned > 50:
            break
        name = _applicant_name_from_line(line)
        if name:
            return name
        if APPLICANT_LABEL_ONLY_RE.match(line):
            pending_label = True
            continue
        if pending_label:
            pending_label = False
            name = _clean_applicant_name(line)
            if name:
                return name
    return ""


COMPANY_LABEL_RE = re.compile(r"^\s*(?:지원\s*기업(?:명)?|기업\s*명|회사\s*명)\s*(?:[:：|]\s*|\s+)(\S.*)$")
POSITION_LABEL_RE = re.compile(r"^\s*(?:지원\s*(?:직무|직책|부문|분야)|모집\s*직무|직무\s*명|포지션)\s*(?:[:：|]\s*|\s+)(\S.*)$")
_COMPANY_ABBREV_RE = re.compile(r"\(\s*(?:주|유)\s*\)\s*([가-힣A-Za-z0-9&+\-]+)")
_HEADER_PLACEHOLDERS = {"미입력", "없음", "해당없음", "지원자", "성명", "이름", "자기소개서", "자소서"}


def _clean_company_name(raw: str) -> str:
    token = re.split(r"[\s(|,]", raw.strip())[0].strip(" .,·-()[]")
    if not (1 <= len(token) <= 30) or token in _HEADER_PLACEHOLDERS or re.search(r"[.!?]", token):
        return ""
    return token


def _clean_position_name(raw: str) -> str:
    token = re.sub(r"\s+", " ", re.split(r"[|(]", raw.strip())[0]).strip(" .,·-()[]")
    if not (1 <= len(token) <= 50) or token in _HEADER_PLACEHOLDERS or re.search(r"[.!?]", token):
        return ""
    return token


def _extract_company_and_position(extracted_text: str) -> tuple[str, str]:
    company_name = ""
    position_name = ""
    scanned = 0
    for line in (part.strip() for part in extracted_text.splitlines()):
        if not line:
            continue
        scanned += 1
        if scanned > 50:
            break
        if not company_name:
            match = COMPANY_LABEL_RE.match(line)
            if match:
                company_name = _clean_company_name(match.group(1))
            else:
                abbrev = _COMPANY_ABBREV_RE.search(line)
                if abbrev:
                    company_name = _clean_company_name(abbrev.group(1))
        if not position_name:
            match = POSITION_LABEL_RE.match(line)
            if match:
                position_name = _clean_position_name(match.group(1))
        if company_name and position_name:
            break
    return company_name, position_name


def _build_suggested_cover_letter_title(company_name: str, position_name: str) -> str:
    company = (company_name or "").strip()
    position = (position_name or "").strip()
    if company and position:
        return f"{company} {position} 자기소개서"[:200]
    if company:
        return f"{company} 자기소개서"[:200]
    if position:
        return f"{position} 자기소개서"[:200]
    return ""


def _classify_cover_letter_locally(extracted_text: str) -> CoverLetterParseResponse:
    buckets = {"motivation": [], "experience": [], "growth": []}
    extra_sections: list[dict[str, str]] = []
    active: str | None = None
    preamble: list[str] = []
    recognized_headings = 0
    applicant_name = _extract_applicant_name(extracted_text)
    company_name, position_name = _extract_company_and_position(extracted_text)
    name_line_consumed = False
    awaiting_name_value = False

    def category_for(line: str) -> str | None:
        heading = re.sub(r"^\s*(?:\d+[.)、]?\s*)", "", line).strip(" #[]【】(){}:：-•·")
        if len(heading) > 70 or re.search(r"[.!?。]$", heading):
            return None
        if re.search(r"지원\s*(?:동기|이유)|입사\s*후\s*포부", heading):
            return "motivation"
        if re.search(r"직무\s*경험|역량|프로젝트|문제\s*해결|성과|협업|경력", heading):
            return "experience"
        if re.search(r"성장\s*(?:과정|배경)|장단점|성격|가치관", heading):
            return "growth"
        return None

    for line in (part.strip() for part in extracted_text.splitlines()):
        if not line:
            continue
        category = category_for(line)
        if category:
            active = category
            recognized_headings += 1
            inline_heading = re.match(r"^\s*(?:\d+[.)、]?\s*)?[^:：]{1,80}[:：]\s*(.+)$", line)
            if inline_heading:
                buckets[category].append(inline_heading.group(1).strip())
            continue
        if active:
            buckets[active].append(line)
        else:
            if applicant_name and not name_line_consumed:
                if _applicant_name_from_line(line) == applicant_name:
                    name_line_consumed = True
                    awaiting_name_value = False
                    continue
                if awaiting_name_value:
                    awaiting_name_value = False
                    if _clean_applicant_name(line) == applicant_name:
                        name_line_consumed = True
                        continue
                elif APPLICANT_LABEL_ONLY_RE.match(line):
                    awaiting_name_value = True
                    continue
            preamble.append(line)

    if not recognized_headings:
        # Preserve unlabelled text exactly rather than guessing which prompt it answers.
        extra_sections.append({"title": "첨부 원문 · 문항 확인 필요", "content": extracted_text.strip()[:20_000]})
    else:
        if preamble:
            extra_sections.append({"title": "문항 미분류", "content": "\n".join(preamble)[:20_000]})

    return CoverLetterParseResponse(
        applicant_name=applicant_name,
        company_name=company_name,
        position_name=position_name,
        suggested_title=_build_suggested_cover_letter_title(company_name, position_name),
        motivation="\n".join(buckets["motivation"])[:20_000],
        experience="\n".join(buckets["experience"])[:20_000],
        growth="\n".join(buckets["growth"])[:20_000],
        extra_sections=extra_sections,
    )


def classify_cover_letter_text(
    extracted_text: str, use_ai: bool = False
) -> CoverLetterParseResponse:
    if not extracted_text.strip():
        raise HTTPException(status_code=422, detail="파일에서 추출된 본문 텍스트가 없습니다.")

    if not use_ai:
        return _classify_cover_letter_locally(extracted_text)

    prompt = f"""
다음은 자기소개서 파일에서 추출한 텍스트입니다.
원문의 사실관계나 문장을 임의로 창작·왜곡하지 말고, 내용을 다음 세 필수 항목으로 분류하세요.
1. motivation: 지원 동기
2. experience: 직무 경험 및 역량
3. growth: 성장과정
4. applicant_name: 원문 머리말의 지원자/성명/이름 표기에 적힌 지원자 성명 (없으면 빈 문자열)
5. company_name: 원문 머리말이나 본문에 명시된 지원 기업명 (예: 본문의 '삼성전자에 지원한 이유'에서 삼성전자; 없으면 빈 문자열, 근거 없는 추측 금지)
6. position_name: 원문 머리말이나 본문에 명시된 지원 직무명/지원 부문 (예: '백엔드 개발자 직무에 지원'; 없으면 빈 문자열, 근거 없는 추측 금지)

세 항목에 명확히 속하지 않거나 별도 문항인 내용은 extra_sections에 (title, content) 형태로 담으세요.
해당 항목에 맞는 내용이 없으면 빈 문자열("")로 두세요.

[추출된 원문]
{extracted_text}
""".strip()

    try:
        data = _generate_structured_json(prompt, CoverLetterParseResponse)
        parsed_response = CoverLetterParseResponse(**data)
    except Exception:
        return _classify_cover_letter_locally(extracted_text)
    if not parsed_response.applicant_name.strip():
        parsed_response.applicant_name = _extract_applicant_name(extracted_text)
    parsed_response.company_name = _clean_company_name(parsed_response.company_name)
    parsed_response.position_name = _clean_position_name(parsed_response.position_name)
    if not parsed_response.company_name or not parsed_response.position_name:
        local_company, local_position = _extract_company_and_position(extracted_text)
        if not parsed_response.company_name:
            parsed_response.company_name = local_company
        if not parsed_response.position_name:
            parsed_response.position_name = local_position
    parsed_response.suggested_title = (
        _build_suggested_cover_letter_title(parsed_response.company_name, parsed_response.position_name)
        or parsed_response.suggested_title.strip()[:200]
    )
    return parsed_response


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

    raw = _generate_structured_json(prompt, LLMProofreadPayload)
    polished = str(raw.get("polished_text") or content).strip()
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

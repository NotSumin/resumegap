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
from app.schemas import (
    CompetencyScore,
    CoverLetterParseResponse,
    CoverLetterProofreadResponse,
    QuestionCheckItem,
)

ALLOWED_EXTENSIONS = (".xlsx", ".docx", ".doc", ".txt")
MAX_FILE_BYTES = 10 * 1024 * 1024  # 10MB


class ProofreadCorrection(BaseModel):
    category: Literal["맞춤법", "띄어쓰기", "문장 표현", "추상적 표현 개선", "부정적 표현 개선"]
    original: str
    suggestion: str
    reason: str


class LLMProofreadPayload(BaseModel):
    corrections: list[ProofreadCorrection]
    polished_text: str


# =========================================================
# 슬라이드 20장 기반 자소서 평가 프레임워크 상수
# =========================================================
ATTITUDE_KEYWORDS = [
    "신뢰", "책임", "적극", "도전", "배려", "긍정", "성실", "원칙", "주도", "끈기",
]
INDIRECT_KEYWORDS = [
    "소통", "커뮤니케이션", "협업", "절충", "우선순위", "역할", "분배",
    "구조화", "분석", "계획", "대안", "아이디어", "관점", "적용", "응용", "활용", "확장",
]
DIRECT_KEYWORDS = [
    "코드", "구현", "프로그래밍", "알고리즘", "자료구조", "데이터베이스", "DB",
    "설계", "API", "Python", "Java", "JavaScript", "TypeScript", "SQL", "React",
    "FastAPI", "Spring", "프로젝트", "배포", "최적화", "모델", "데이터",
]

QUESTION_CRITERIA_MAP: dict[str, list[tuple[str, list[str], str]]] = {
    "지원동기": [
        (
            "우리 기업을 선택한 이유와 실제 접점이 명확한가?",
            ["기업", "비전", "서비스", "제품", "인턴", "공모전", "서포터즈", "박람회", "블로그", "이용", "사용"],
            "단순 인터넷 기업 분석을 넘어 제품 사용, 인턴, 공모전, 박람회, 블로그 방문 등 실제 접점 스토리를 반영하세요.",
        ),
        (
            "기업에 대한 관심도·이해도가 높고 입사 의지가 뚜렷한가?",
            ["관심", "이해", "가치", "방향", "기여", "목표", "함께"],
            "기업의 핵심 가치·사업 방향에 대한 이해와 입사 후 기여 의지를 명확히 드러내세요.",
        ),
        (
            "기업의 요구사항과 지원동기가 직무 역량으로 연결되는가?",
            ["역량", "직무", "연결", "개발", "기술", "경험"],
            "미사여구 대신 기업이 요구하는 직무 역량과 본인의 경험을 직접 연결하세요.",
        ),
    ],
    "입사 후 포부": [
        (
            "직업적 목표와 그 목표의 근거가 명확한가?",
            ["목표", "전문가", "리더", "엔지니어", "개발자", "근거", "경험"],
            "입사 후 이루고자 하는 직무 목표와 그 목표를 세운 객관적 근거를 제시하세요.",
        ),
        (
            "목표 달성 방법과 계획이 현실적인가?",
            ["단계", "계획", "프로젝트", "학습", "구축", "개선", "방법"],
            "추상적 다짐을 피하고 단기·중장기 실행 계획과 구체적 방법을 제시하세요.",
        ),
        (
            "기업과의 상생을 추구하는가?",
            ["상생", "함께", "성장", "기여", "효율", "혁신", "성과"],
            "개인의 역량 향상이 기업의 실질적 성과와 어떻게 상생하는지 연결하세요.",
        ),
    ],
    "직무 적합성": [
        (
            "지원 직무에 대한 이해도가 높고 구체적으로 노력한 사항이 있는가?",
            ["구현", "개발", "설계", "분석", "알고리즘", "자료구조", "데이터베이스", "언어", "교육", "수료", "실습"],
            "현재 학습 중인 프로그래밍 언어, 국비 교육, 프로젝트, 실습 등 구체적 직무 노력을 추가하세요.",
        ),
        (
            "그 노력이 실효성이 있으며 종합적으로 업무를 수행할 가능성이 있는가?",
            ["성과", "해결", "개선", "적용", "결과", "효율", "완료", "%"],
            "노력이 어떤 실질적 성과나 문제 해결로 이어졌는지 구체적 사실과 수치로 증명하세요.",
        ),
    ],
    "성장과정": [
        (
            "주도적인 삶의 모습과 자신만의 기준이 보이는가?",
            ["주도", "선택", "기준", "원칙", "목표", "결정", "스스로"],
            "타의가 아닌 자신만의 판단 기준을 바탕으로 주도적으로 행동한 이유(Why)를 제시하세요.",
        ),
        (
            "성장 과정에 일관성이 있으며 기업의 인재상과 부합하는가?",
            ["꾸준히", "지속", "책임", "신뢰", "도전", "적극", "배려", "긍정"],
            "성장 과정의 일관된 태도역량(책임성, 도전성 등)이 기업 인재상과 맞닿아 있는지 연결하세요.",
        ),
    ],
    "목표 달성·경험": [
        (
            "요구 항목과 부합하며 경험에 대한 의도(Why)가 분명한가?",
            ["위해", "목적", "의도", "이유", "배경", "문제", "목표"],
            "단순 경험 나열을 피하고 '왜' 그 목표를 선택했는지 분명한 의도와 이유를 밝히세요.",
        ),
        (
            "특별한 노력(How)이 있었고 경험의 결과가 명확한가?",
            ["방법", "전략", "우선순위", "역할", "대안", "아이디어", "결과", "달성", "개선"],
            "'어떻게' 해결했는지 구체적 실행 방법과 명확한 결과(수치 등)를 디테일하게 작성하세요.",
        ),
        (
            "경험을 통해 배운 점을 직무에 활용할 수 있는가?",
            ["배운", "깨달은", "느낀", "성장", "적용", "활용"],
            "경험을 통해 얻은 것·배운 것·깨달은 점을 지원 직무에 어떻게 활용할지 연결하세요.",
        ),
    ],
    "성격의 장단점": [
        (
            "장점이 명확하게 드러나며 객관적인 근거를 갖추었는가?",
            ["장점", "강점", "소통", "분석", "책임", "계획", "사례", "결과"],
            "성격의 장점이 추상적 표현에 그치지 않도록 객관적 행동 사례와 근거를 제시하세요.",
        ),
        (
            "단점을 솔직하게 설명하고 극복하려는 노력이 보이는가?",
            ["단점", "보완", "극복", "개선", "노력", "습관"],
            "부정적 표현이나 지나친 겸손을 피하고, 단점을 극복한 과정과 성장 가능성에 집중하세요.",
        ),
    ],
}

QUESTION_TIPS_MAP: dict[str, list[str]] = {
    "지원동기": [
        "단순 인터넷 기업 분석을 넘어 제품·시설 이용, 공모전, 인턴, 기업 블로그 등 실제 접점 스토리를 활용하세요.",
        "미사여구보다는 직무 역량 키워드와 현재 학습 중인 개발/직무 공부 경험을 연결하면 설득력이 높아집니다.",
    ],
    "입사 후 포부": [
        "막연한 태도('열심히 하겠습니다') 대신 단계별 직무 목표와 현실적인 실행 계획을 제시하세요.",
        "본인의 강점이 기업 비즈니스에 기여하는 상생 시나리오를 강조하세요.",
    ],
    "직무 적합성": [
        "직무 직접 경험이 적다면 국비 교육, 현장실습, 아르바이트 경험을 재구성해 직무 연관성 시나리오를 만드세요.",
        "코드 이해·구현, 프로그래밍 언어 활용, 자료구조/알고리즘, DB 설계 등 직접역량 키워드를 구체화하세요.",
    ],
    "성장과정": [
        "행동하고 결정한 것에 대해 '왜(Why)?'와 '어떻게(How)?'가 모두 드러나도록 작성하세요.",
        "신뢰성·책임성·적극성·도전성 등 기업의 인재상과 연결되는 태도역량을 강조하세요.",
    ],
    "목표 달성·경험": [
        "보통의 경험이라도 단순 나열하지 말고 얻은 것·배운 것·느낀 것·깨달은 점을 중심으로 차별화하세요.",
        "수치와 구체적 사실로 디테일을 살려 실제 역량을 증명하세요.",
    ],
    "성격의 장단점": [
        "실패 경험이나 단점은 숨기지 말되, 극복 과정과 성장 가능성에 중점을 두어 긍정적으로 표현하세요.",
    ],
}


def detect_question_type(section_title: str) -> str:
    title = section_title.replace(" ", "")
    if "지원동기" in title or "지원한이유" in title:
        return "지원동기"
    if "포부" in title or "입사후" in title:
        return "입사 후 포부"
    if "장단점" in title or "장점" in title or "단점" in title:
        return "성격의 장단점"
    if "성장과정" in title or "성장배경" in title:
        return "성장과정"
    if "직무" in title or "역량" in title or "전문성" in title:
        return "직무 적합성"
    return "목표 달성·경험"


def _analyze_competencies(text: str) -> CompetencyScore:
    lower_text = text.lower()

    def match_keywords(keywords: list[str]) -> list[str]:
        return [kw for kw in keywords if kw.lower() in lower_text]

    att_hits = match_keywords(ATTITUDE_KEYWORDS)
    ind_hits = match_keywords(INDIRECT_KEYWORDS)
    dir_hits = match_keywords(DIRECT_KEYWORDS)

    def to_score(hits: list[str]) -> int:
        return min(100, 35 + len(hits) * 15) if hits else 30

    return CompetencyScore(
        attitude=to_score(att_hits),
        indirect=to_score(ind_hits),
        direct=to_score(dir_hits),
    )


def _evaluate_question_checklist(q_type: str, text: str) -> list[QuestionCheckItem]:
    items: list[QuestionCheckItem] = []
    for criterion, keywords, guide in QUESTION_CRITERIA_MAP.get(q_type, []):
        passed = any(kw in text for kw in keywords)
        items.append(
            QuestionCheckItem(
                question_type=q_type,
                criterion=criterion,
                passed=passed,
                feedback="핵심 평가 기준이 문맥에 잘 반영되어 있습니다." if passed else guide,
            )
        )

    has_detail = bool(re.search(r"\d+(?:%|명|개|건|배|시간|일|주|개월|년|회)", text))
    items.append(
        QuestionCheckItem(
            question_type=q_type,
            criterion="추상적 표현을 피하고 구체적 사실·수치 디테일을 포함했는가?",
            passed=has_detail,
            feedback="구체적 수치와 사실 디테일이 포함되어 설득력이 높습니다."
            if has_detail
            else "막연한 표현 대신 기간, 규모, 개선 수치 등 구체적 사실과 명확한 결과를 보강하세요.",
        )
    )
    return items


def extract_text_from_file(filename: str, raw_bytes: bytes) -> str:
    lower_name = filename.lower()
    if not lower_name.endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(
            status_code=400,
            detail="지원하지 않는 파일 형식입니다. (.xlsx, .docx, .doc, .txt만 가능)",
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

    if lower_name.endswith(".doc"):
        try:
            text = raw_bytes.decode("utf-8-sig", errors="ignore")
        except Exception:
            text = raw_bytes.decode("latin-1", errors="ignore")
        import re as _re
        text = _re.sub(r"<script[^>]*>.*?</script>", " ", text, flags=_re.DOTALL | _re.IGNORECASE)
        text = _re.sub(r"<style[^>]*>.*?</style>", " ", text, flags=_re.DOTALL | _re.IGNORECASE)
        text = _re.sub(r"<[^>]+>", " ", text)
        text = _re.sub(r"\s+", " ", text).strip()
        if text:
            return text
        raise HTTPException(status_code=400, detail="DOC 파일에서 텍스트를 추출할 수 없습니다.")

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
    q_type = detect_question_type(section_title)
    criteria_lines = "\n".join(
        f"- {criterion}" for criterion, _, _ in QUESTION_CRITERIA_MAP.get(q_type, [])
    )
    limit_note = (
        f"목표 글자 수 제한(공백 포함): {max_length}자 이내로 최대한 가깝게 조절"
        if max_length
        else "별도 글자 수 제한 없음"
    )

    prompt = f"""
당신은 한국어 자기소개서 전문 코치입니다.
문항 [{section_title}] (분류: {q_type})의 본문을 다음 전략과 평가 기준에 따라 분석하고 교정하세요.

[핵심 작성 전략 및 코칭 원칙]
1. 근거 명확성: 행동·결정에 대한 분명한 이유('왜?')와 실행 방법('어떻게?')이 드러나야 합니다.
2. 역량 중심: 단순 태도보다 직무 역량 키워드(직접역량·간접역량·태도역량)를 어필하세요.
3. 차별성과 성장: 경험을 단순 나열하지 말고 얻은 것·배운 것·느낀 것·깨달은 점을 강조하세요.
4. 디테일과 사실성: '최선을 다하겠다' 같은 추상적·막연한 표현을 구체적 사실과 결과 중심으로 다듬으세요.
5. 긍정적 표현: 자신의 가치를 지나치게 낮추는 겸손·부정적 표현('부족하지만' 등)은 극복 과정과 성장 가능성 중심으로 바꾸세요.
6. 분량 준수: {limit_note}

[{q_type} 문항 핵심 평가 기준]
{criteria_lines}

원문의 경험·수치·사실관계를 절대 왜곡하거나 창작하지 말고 유지하면서,
수정할 항목을 찾아 corrections 배열에 담고 전체를 자연스럽게 다듬은 polished_text를 작성하세요.
각 correction 항목에는 category("맞춤법" | "띄어쓰기" | "문장 표현" | "추상적 표현 개선" | "부정적 표현 개선"), original, suggestion, reason을 포함하세요.

[원문]
{content}
""".strip()

    raw = _generate_structured_json(prompt, LLMProofreadPayload)
    polished = str(raw.get("polished_text") or content).strip()
    with_spaces = len(polished)
    without_spaces = len("".join(polished.split()))
    within_limit = (with_spaces <= max_length) if max_length is not None else None

    competency_scores = _analyze_competencies(polished)
    checklist = _evaluate_question_checklist(q_type, polished)
    writing_tips = QUESTION_TIPS_MAP.get(q_type, [])

    return CoverLetterProofreadResponse(
        section_key=section_key,
        section_title=section_title,
        corrections=raw.get("corrections", []),
        polished_text=polished,
        char_count_with_spaces=with_spaces,
        char_count_without_spaces=without_spaces,
        is_within_limit=within_limit,
        detected_question_type=q_type,
        competency_scores=competency_scores,
        checklist=checklist,
        writing_tips=writing_tips,
    )

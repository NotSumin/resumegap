import asyncio
import ipaddress
import io
import json
import re
import socket
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from typing import Literal
from uuid import uuid4
from urllib.parse import parse_qs, urljoin, urlparse

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile, status
import httpx
from openai import OpenAI
from pydantic import BaseModel, Field, HttpUrl
from bs4 import BeautifulSoup

from app import database, guest_store
from app.auth import get_optional_user
from app.config import get_openai_api_key
from app.schemas import JobCreate, JobResponse

load_dotenv()

router = APIRouter(prefix="/jobs", tags=["jobs"])


class JobAttachmentPreview(BaseModel):
    company: str = ""
    title: str = ""
    description: str
    source_url: str = ""
    filename: str
    notice: str


class JobUrlExtractRequest(BaseModel):
    url: HttpUrl


class JobUrlExtractResponse(BaseModel):
    company: str = ""
    title: str = ""
    description: str
    source_url: str
    notice: str


async def _validate_public_http_url(url: str) -> None:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password:
        raise HTTPException(status_code=422, detail="공개된 http 또는 https 공고 URL을 입력해 주세요.")
    try:
        results = await asyncio.to_thread(socket.getaddrinfo, parsed.hostname, parsed.port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)
    except OSError as exc:
        raise HTTPException(status_code=422, detail="공고 URL의 서버 주소를 확인할 수 없습니다.") from exc
    if not results or any(not ipaddress.ip_address(item[4][0]).is_global for item in results):
        raise HTTPException(status_code=422, detail="내부망 또는 사설 네트워크 주소는 가져올 수 없습니다.")


async def _fetch_saramin_job_html(url: str) -> tuple[str, str]:
    parsed = urlparse(url)
    rec_idx = parse_qs(parsed.query).get("rec_idx", [""])[0]
    if not re.fullmatch(r"\d{1,20}", rec_idx):
        raise HTTPException(status_code=422, detail="사람인 상세 공고 URL에서 공고 번호(rec_idx)를 찾지 못했습니다. 검색 목록 주소가 아닌 공고 상세 주소를 입력해 주세요.")

    endpoint = "https://www.saramin.co.kr/zf_user/jobs/relay/view-ajax"
    await _validate_public_http_url(endpoint)
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept": "text/html, */*; q=0.01",
        "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
        "Origin": "https://www.saramin.co.kr",
        "Referer": url,
        "X-Requested-With": "XMLHttpRequest",
    }
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(15.0), follow_redirects=False) as client:
            response = await client.post(endpoint, data={"rec_idx": rec_idx}, headers=headers)
            if response.is_redirect:
                raise HTTPException(status_code=502, detail="사람인 공고 본문 요청이 다른 페이지로 이동했습니다. 상세 공고 URL을 확인해 주세요.")
            response.raise_for_status()
            if len(response.content) > 5 * 1024 * 1024:
                raise HTTPException(status_code=413, detail="사람인 공고 내용이 너무 커서 불러올 수 없습니다.")
            html = response.text
            try:
                payload = response.json()
                fragments: list[str] = []

                def collect_html(value: object) -> None:
                    if isinstance(value, str) and "<" in value and ">" in value:
                        fragments.append(value)
                    elif isinstance(value, dict):
                        for child in value.values():
                            collect_html(child)
                    elif isinstance(value, list):
                        for child in value:
                            collect_html(child)

                collect_html(payload)
                if fragments:
                    html = "\n".join(fragments)
            except ValueError:
                pass
            if len(BeautifulSoup(html, "html.parser").get_text(" ", strip=True)) < 80:
                raise HTTPException(status_code=422, detail="사람인 응답에서 공고 본문을 찾지 못했습니다. 공고가 비공개·마감됐거나 사람인 응답 형식이 바뀌었을 수 있습니다.")
            return html, url
    except HTTPException:
        raise
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=502, detail=f"사람인에서 공고 본문 요청을 거절했습니다. (HTTP {exc.response.status_code})") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=502, detail="사람인 공고 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.") from exc


async def _fetch_public_job_page(url: str) -> tuple[str, str]:
    parsed = urlparse(url)
    hostname = (parsed.hostname or "").lower()
    if hostname == "saramin.co.kr" or hostname.endswith(".saramin.co.kr"):
        await _validate_public_http_url(url)
        return await _fetch_saramin_job_html(url)

    current_url = url
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", "Accept": "text/html,application/xhtml+xml", "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7"}
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(12.0), follow_redirects=False, max_redirects=0) as client:
            for _ in range(5):
                await _validate_public_http_url(current_url)
                async with client.stream("GET", current_url, headers=headers) as response:
                    if response.is_redirect:
                        location = response.headers.get("location")
                        if not location:
                            raise HTTPException(status_code=422, detail="공고 페이지가 올바르지 않은 이동 주소를 반환했습니다.")
                        current_url = urljoin(current_url, location)
                        continue
                    response.raise_for_status()
                    content_type = response.headers.get("content-type", "").lower()
                    if "html" not in content_type and "xhtml" not in content_type:
                        raise HTTPException(status_code=415, detail="현재는 웹페이지 형식의 공고 URL만 가져올 수 있습니다. PDF는 파일로 첨부해 주세요.")
                    chunks = bytearray()
                    async for chunk in response.aiter_bytes():
                        chunks.extend(chunk)
                        if len(chunks) > 5 * 1024 * 1024:
                            raise HTTPException(status_code=413, detail="공고 페이지 크기가 너무 커서 읽을 수 없습니다.")
                    charset = response.encoding or "utf-8"
                    return bytes(chunks).decode(charset, errors="replace"), str(response.url)
        raise HTTPException(status_code=422, detail="공고 페이지의 이동 횟수가 너무 많습니다.")
    except HTTPException:
        raise
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=502, detail=f"공고 사이트가 페이지 요청을 거절했습니다. (HTTP {exc.response.status_code})") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=502, detail="공고 페이지에 연결하지 못했습니다. URL과 사이트 접근 가능 여부를 확인해 주세요.") from exc


def _extract_job_page_fields(html: str) -> tuple[str, str, str]:
    soup = BeautifulSoup(html, "html.parser")
    title = ""
    company = ""
    structured_description = ""

    def first_text(node: object) -> str:
        if isinstance(node, dict):
            return str(node.get("name") or node.get("alternateName") or "").strip()
        return " ".join(node.get_text(" ", strip=True).split()) if node else ""

    def collect_job_postings(value: object) -> list[dict[str, object]]:
        if isinstance(value, list):
            return [item for child in value for item in collect_job_postings(child)]
        if not isinstance(value, dict):
            return []
        raw_type = value.get("@type", [])
        types = raw_type if isinstance(raw_type, list) else [raw_type]
        found = [value] if any(str(item).lower() == "jobposting" for item in types) else []
        for child in value.values():
            found.extend(collect_job_postings(child))
        return found

    for script in soup.find_all("script", attrs={"type": re.compile(r"ld\+json", re.I)}):
        try:
            payload = json.loads(script.string or script.get_text())
        except (TypeError, ValueError):
            continue
        job_postings = collect_job_postings(payload)
        if not job_postings:
            continue
        posting = job_postings[0]
        title = str(posting.get("title") or "").strip()
        company = first_text(posting.get("hiringOrganization"))
        structured_description = str(posting.get("description") or "").strip()
        if title or company or structured_description:
            break

    if not title:
        for selector in (
            ".tit_job", ".job_tit", ".recruitment-title", ".job-title",
            "[data-testid*='job-title']", "[class*='jobTitle']",
            "main h1", "article h1", "h1",
        ):
            title = first_text(soup.select_one(selector))
            if title:
                break
    if not company:
        for selector in (".company_name", ".company_nm", ".company-name", "[itemprop='hiringOrganization']"):
            company = first_text(soup.select_one(selector))
            if company:
                break

    for key in ("og:site_name", "application-name"):
        node = soup.find("meta", attrs={"property": key}) or soup.find("meta", attrs={"name": key})
        if node and node.get("content"):
            company = company or node["content"].strip()
            break
    page_title = soup.title.get_text(" ", strip=True) if soup.title else ""
    description = ""
    for key in ("og:description", "description"):
        node = soup.find("meta", attrs={"property": key}) or soup.find("meta", attrs={"name": key})
        if node and node.get("content"):
            description = node["content"].strip()
            break
    for node in soup(["script", "style", "noscript", "svg", "header", "footer", "nav", "aside"]):
        node.decompose()
    main = soup.find("main") or soup.find("article") or soup.body or soup
    text = "\n".join(line.strip() for line in main.get_text("\n").splitlines() if line.strip())
    structured_description = BeautifulSoup(structured_description, "html.parser").get_text(" ", strip=True)
    description = structured_description or description
    if description and description not in text:
        text = f"{description}\n{text}"
    text = text[:20_000]
    if len(text) < 80:
        raise HTTPException(status_code=422, detail="공고 본문을 읽지 못했습니다. 로그인 필요 페이지나 JavaScript로만 표시되는 페이지는 파일 첨부를 이용해 주세요.")
    company_guess, title_guess = _suggest_job_fields(text)
    company = company or company_guess
    title = title or title_guess
    if not title and page_title:
        normalized_page_title = " ".join(page_title.split())
        is_generic_title = normalized_page_title.lower() in {
            "사람인", "채용", "채용정보", "채용공고", "careers", "career", "jobs", "job search",
        }
        if not is_generic_title and normalized_page_title != company:
            title = normalized_page_title
    return company[:150], title[:150], text


def _suggest_job_fields(text: str) -> tuple[str, str]:
    lines = [" ".join(line.split()).strip(" -•|\t") for line in text.splitlines()]
    lines = [line for line in lines if line]
    company = ""
    title = ""
    company_index = next((index for index, line in enumerate(lines) if re.match(r"(?:회사명|기업명|회사|기업)(?:\s*[:：])?$", line) or re.match(r"(?:회사명|기업명|회사|기업)\s*[:：]", line)), -1)
    if company_index >= 0:
        match = re.match(r"(?:회사명|기업명|회사|기업)\s*[:：]?\s*(.{2,100})", lines[company_index])
        company = match.group(1).strip() if match else (lines[company_index + 1] if company_index + 1 < len(lines) else "")
    if not company:
        for line in lines[:20]:
            if re.search(r"(?:\(주\)|㈜|주식회사|유한회사)", line) and len(line) <= 100:
                company = line
                break
    title_index = next((index for index, line in enumerate(lines) if re.match(r"(?:모집\s*직무|모집\s*분야|채용\s*분야|직무명|포지션)(?:\s*[:：])?$", line) or re.match(r"(?:모집\s*직무|모집\s*분야|채용\s*분야|직무명|포지션)\s*[:：]", line)), -1)
    if title_index >= 0:
        match = re.match(r"(?:모집\s*직무|모집\s*분야|채용\s*분야|직무명|포지션)\s*[:：]?\s*(.{2,120})", lines[title_index])
        title = match.group(1).strip() if match else (lines[title_index + 1] if title_index + 1 < len(lines) else "")
    if not title:
        for line in lines[:15]:
            candidate = re.sub(r"\s+", " ", line)
            if (
                len(candidate) >= 6
                and len(candidate) <= 120
                and not re.search(r"GOODVIBE|INTERVIEW PREP|채용\s*공고|사람인|출처\s*:", candidate, re.I)
                and not re.search(r"(?:마감|확인일|경력|학력|근무지)\s*[:：]", candidate)
                and ("개발자" in candidate or "채용" in candidate or "모집" in candidate or "엔지니어" in candidate)
            ):
                title = candidate
                break
    if not title:
        title = next((line for line in lines[:20] if 4 <= len(line) <= 60 and line != company and not re.search(r"GOODVIBE|INTERVIEW PREP|사람인|지원자격|주요업무|복리후생|근무조건|마감일|접수기간|채용\s*공고|^회사명$|^기업명$", line, re.I)), "")
    title = re.split(r"(?:입니다|합니다)[.!?]?\s*", title, maxsplit=1)[0].strip()
    if title.endswith(" 채용"):
        title = title[:-3].strip()
    return company[:150], title[:150]


async def _read_job_attachment(file: UploadFile) -> str:
    filename = (file.filename or "").lower()
    suffix = filename.rsplit(".", 1)[-1] if "." in filename else ""
    if suffix not in {"pdf", "txt", "docx"}:
        raise HTTPException(status_code=415, detail="공고 첨부는 PDF, DOCX, TXT 파일만 지원합니다.")
    data = await file.read(10 * 1024 * 1024 + 1)
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="공고 파일은 10MB 이하로 첨부해 주세요.")
    try:
        if suffix == "pdf":
            try:
                from pypdf import PdfReader
            except ImportError as exc:
                raise HTTPException(status_code=503, detail="PDF 처리 모듈이 없습니다. 백엔드에서 requirements.txt를 설치해 주세요.") from exc
            text = "\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(data)).pages)
        elif suffix == "docx":
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                xml = ET.fromstring(archive.read("word/document.xml"))
            text = "\n".join(
                "".join(node.text or "" for node in paragraph.iter() if node.tag.endswith("}t"))
                for paragraph in xml.iter()
                if paragraph.tag.endswith("}p")
            )
        else:
            try:
                text = data.decode("utf-8-sig")
            except UnicodeDecodeError:
                text = data.decode("cp949", errors="replace")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=422, detail="첨부 공고에서 글자를 읽지 못했습니다.") from exc
    cleaned = "\n".join(line.strip() for line in text.splitlines() if line.strip())
    if not cleaned:
        raise HTTPException(status_code=422, detail="첨부 파일에 읽을 수 있는 공고 내용이 없습니다.")
    return cleaned[:20_000]


def _job_response(record: dict) -> JobResponse:
    fields = JobResponse.model_fields
    return JobResponse.model_validate({key: record[key] for key in fields if key in record})


def _clean_text(text: str, max_len: int) -> str:
    # 1. Remove markdown links [label](url) -> label
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    # 2. Remove full URLs
    text = re.sub(r"https?://\S+", "", text)
    # 3. Remove parenthesized domain citations like (jobs-trend.com) or (www.jobkorea.co.kr)
    text = re.sub(r"\(\s*(?:www\.)?[a-zA-Z0-9-]+\.(?:com|co\.kr|kr|net|org|io|ai)\s*\)", "", text)
    # 4. Remove standalone domain names like jobs-trend.com
    text = re.sub(r"\b(?:www\.)?[a-zA-Z0-9-]+\.(?:com|co\.kr|kr|net|org|io|ai)\b", "", text)
    # 5. Clean leftover empty parentheses or trailing punctuation
    text = re.sub(r"\(\s*\)", "", text)
    text = " ".join(text.split()).strip(" .")
    return text[:max_len]


def _web_search_source_urls(response: object) -> list[str]:
    """Return clickable HTTP(S) sources supplied by the Responses web search tool."""
    source_urls: list[str] = []

    def add_source(value: object) -> None:
        if not isinstance(value, str):
            return
        candidate = value.strip()
        parsed = urlparse(candidate)
        if parsed.scheme not in {"http", "https"} or not parsed.hostname:
            return
        if candidate not in source_urls:
            source_urls.append(candidate)

    for item in getattr(response, "output", []) or []:
        action = getattr(item, "action", None)
        for source in getattr(action, "sources", []) or []:
            add_source(getattr(source, "url", None))

        for content in getattr(item, "content", []) or []:
            for annotation in getattr(content, "annotations", []) or []:
                if getattr(annotation, "type", None) == "url_citation":
                    add_source(getattr(annotation, "url", None))

    return source_urls[:12]

class JobUrlParseRequest(BaseModel):
    url: HttpUrl
    resume_skills: list[str] = Field(default_factory=list)
    resume_summary: str = Field(default="")
    posting_text: str = Field(default="", max_length=20_000)


class ParsedJobAnalysis(BaseModel):
    # 1. 실제 채용 공고 원문 기준 정보
    company: str = Field(max_length=150, description="순수 회사명만 간결하게 기재")
    title: str = Field(max_length=150, description="모집 직무명만 간결하게 기재")
    job_field: str = Field(
        default="공고 미기재",
        description="모집 분야 또는 부서/직군 (예: 백엔드 개발, AI 엔지니어링, 플랫폼 개발 등)",
    )
    location: str = Field(
        default="공고 미기재",
        description="근무 지역 (예: 서울 강남구, 경기 성남시 판교 등)",
    )
    required_experience: str = Field(
        default="경력 무관 / 공고 미기재",
        description="필요 경력 요약 (예: 신입, 경력 2년 이상, 신입/경력 무관 등)",
    )
    required_certifications: list[str] = Field(
        default_factory=list,
        description="필수 또는 우대 자격증 목록 (없으면 빈 리스트)",
    )
    required_skills: list[str] = Field(default_factory=list, description="공고 원문에 명시된 필수 기술 스택")
    required_qualifications: list[str] = Field(
        default_factory=list, description="기타 필수 자격요건 (학력, 전공, 병역 등)"
    )
    preferred_qualifications: list[str] = Field(
        default_factory=list, description="우대사항"
    )
    description: str = Field(description="실제 채용 공고 본문에 명시된 주요 업무 및 세부 내용 요약")
    official_benefits: str = Field(
        default="공고 원문 미기재",
        description="실제 채용 공고 본문에 직접 적혀 있는 복지 및 처우 조건",
    )

    # 2. 외부 사이트 기반 기업 분석 정보
    salary_and_bonus: str = Field(default="자료 없음", description="외부 사이트 기준 연봉 및 성과급 (출처 표기)")
    external_benefits: str = Field(default="자료 없음", description="외부 사이트 기준 복지 정보 (식대, 복지포인트 등)")
    financials: str = Field(default="자료 없음", description="매출액 및 영업이익 (기준 연도 포함)")
    employee_growth_and_tenure: str = Field(default="자료 없음", description="인원 증감률 및 평균 근속연수")
    work_life_balance: str = Field(default="자료 없음", description="워라밸 및 사내 평점 (잡플래닛/블라인드 등)")
    hiring_frequency: str = Field(default="자료 없음", description="채용 공고 빈도 및 최근 채용 동향")
    recent_news: list[str] = Field(default_factory=list, description="최근 기업 관련 주요 뉴스 (최대 3건)")

    # 3. 출처·신뢰도 및 차이 안내
    company_info_sources: list[str] = Field(
        default_factory=list,
        description="기업 정보를 확인한 공식 사이트명 목록. 응답의 출처 링크는 실제 웹 검색 결과에서 별도로 추가합니다.",
    )
    company_info_status: Literal["verified", "unknown", "mismatch"] = Field(
        default="unknown",
        description="외부 자료가 일관되게 확인되면 verified, 자료가 부족하면 unknown, 사이트 간 수치나 공고 내용이 서로 다르면 mismatch",
    )
    data_discrepancy_note: str = Field(
        default="",
        description="자료가 없거나 사이트 간 연봉·인원·복지 정보가 서로 다른 경우 그 차이를 명확히 설명하는 안내 문구",
    )

    # 4. 조건 일치도 기반 보완 전략
    ai_strategy: str = Field(
        description="공고 요구 조건 대비 지원자 이력서의 부족한 경험·역량을 보완하는 구체적 전략 (확정적 합격 확률 표현 금지)"
    )


class JobUrlParseResponse(BaseModel):
    job: JobResponse
    analysis: ParsedJobAnalysis
    source_checked_at: str
    company_info_checked_at: str


@router.post(
    "/parse-url",
    response_model=JobUrlParseResponse,
    status_code=status.HTTP_201_CREATED,
    summary="채용 공고 URL AI 분석 및 등록",
)
def parse_and_create_job(
    payload: JobUrlParseRequest,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> JobUrlParseResponse:
    api_key = get_openai_api_key()
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="OPENAI_API_KEY가 없거나 올바르지 않습니다. backend/.env에 실제 API 키를 설정해 주세요.",
        )

    client = OpenAI(api_key=api_key)
    posting_source_text = payload.posting_text.strip()
    source_host = (urlparse(str(payload.url)).hostname or "").lower()
    if not posting_source_text and (source_host == "saramin.co.kr" or source_host.endswith(".saramin.co.kr")):
        try:
            posting_html, _ = asyncio.run(_fetch_saramin_job_html(str(payload.url)))
            _, _, posting_source_text = _extract_job_page_fields(posting_html)
        except HTTPException:
            raise

    resume_context = ""
    if payload.resume_skills or payload.resume_summary:
        resume_context = (
            f"\n[지원자 이력서 참고 정보]\n"
            f"- 보유 기술: {', '.join(payload.resume_skills)}\n"
            f"- 요약: {payload.resume_summary}"
        )
    posting_context = f"\n[사람인 공고 원문]\n{posting_source_text[:20_000]}" if posting_source_text else ""

    try:
        response = client.responses.parse(
            model="gpt-6.2-astra",
            reasoning={"effort": "low"},
            tools=[{"type": "web_search"}],
            tool_choice="required",
            include=["web_search_call.action.sources"],
            max_tool_calls=2,
            input=[
                {
                    "role": "system",
                    "content": (
                        "당신은 한국 채용 시장 전문 AI 커리어 애널리스트입니다. "
                        "주어진 채용 공고 URL과 해당 기업을 웹 검색으로 조사하여 다음 원칙을 철저히 지켜 구조화하세요:\n"
                        "1) 실제 공고 원문과 외부 기업 정보를 엄격히 구분하세요.\n"
                        "   - 공고 원문 요약: 회사명(순수 기업명만), 모집 직무(title), 모집 분야(job_field), 근무 지역(location), "
                        "필요 경력(required_experience), 필요 자격증(required_certifications), 필수 기술 스택(required_skills), "
                        "주요 업무(description), 기타 필수 자격요건(required_qualifications), 우대사항(preferred_qualifications), 공고 내 복지(official_benefits)\n"
                        "   - 외부 사이트 기업 분석: 연봉/성과급, 외부 복지(external_benefits), 매출액/영업이익, 인원 증감률, 워라밸, 근속연수, 채용 빈도, 관련 뉴스\n"
                        "2) 연봉·복지·재무·근속연수 등 외부 정보에는 검색 결과에서 실제 확인한 출처 사이트명(company_info_sources)을 기록하세요. 출처를 지어내지 마세요.\n"
                        "3) 자료가 없거나 사이트 간 수치가 서로 다를 경우 절대 추측해 메우지 말고:\n"
                        "   - 없는 항목은 '자료 없음'으로 표기하고 company_info_status를 'unknown'으로 설정하세요.\n"
                        "   - 사이트 간 정보나 공고 원문과 외부 정보가 상충하면 company_info_status를 'mismatch'로 설정하고 data_discrepancy_note에 차이를 명확히 안내하세요.\n"
                        "4) 외부 기업 정보 검색은 최대 2회로 제한하고, 공식 자료와 신뢰도 높은 출처를 우선하세요. 찾지 못한 수치는 재검색을 반복하지 말고 '자료 없음'으로 표기하세요.\n"
                        "5) 합격 전략(ai_strategy)은 확정적인 합격 확률 표현 대신, 부족한 경험이나 역량을 어떻게 보완할지 중심으로 작성하세요.\n"
                        "6) company_info_sources 외의 모든 필드 값에는 마크다운 링크([출처](URL))나 URL을 포함하지 말고 순수 텍스트만 작성하세요."
                    ),
                },
                {
                    "role": "user",
                    "content": f"다음 채용 공고 URL을 분석해 주세요: {payload.url}{posting_context}{resume_context}",
                },
            ],
            text_format=ParsedJobAnalysis,
        )
        parsed: ParsedJobAnalysis = response.output_parsed
        if parsed is None:
            raise ValueError("OpenAI returned no structured job analysis")
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI 공고 분석 중 오류가 발생했습니다: {exc}",
        ) from exc


    parsed.company = _clean_text(parsed.company, 150) or "기업명 미확인"
    parsed.title = _clean_text(parsed.title, 150) or "직무명 미확인"
    parsed.job_field = _clean_text(parsed.job_field, 150) or "공고 미기재"
    parsed.location = _clean_text(parsed.location, 150) or "공고 미기재"
    parsed.required_experience = _clean_text(parsed.required_experience, 150) or "공고 미기재"
    parsed.required_certifications = [_clean_text(c, 100) for c in parsed.required_certifications if c.strip()]
    parsed.description = _clean_text(parsed.description, 5000)
    parsed.official_benefits = _clean_text(parsed.official_benefits, 1000)
    parsed.salary_and_bonus = _clean_text(parsed.salary_and_bonus, 500) or "자료 없음"
    parsed.external_benefits = _clean_text(parsed.external_benefits, 500) or "자료 없음"
    parsed.financials = _clean_text(parsed.financials, 500) or "자료 없음"
    parsed.employee_growth_and_tenure = _clean_text(parsed.employee_growth_and_tenure, 500) or "자료 없음"
    parsed.work_life_balance = _clean_text(parsed.work_life_balance, 500) or "자료 없음"
    parsed.hiring_frequency = _clean_text(parsed.hiring_frequency, 500) or "자료 없음"
    parsed.recent_news = [_clean_text(n, 300) for n in parsed.recent_news if n.strip()]
    parsed.company_info_sources = _web_search_source_urls(response)
    parsed.data_discrepancy_note = _clean_text(parsed.data_discrepancy_note, 1000)
    parsed.ai_strategy = _clean_text(parsed.ai_strategy, 3000)


    sources_text = ", ".join(
        urlparse(source).hostname.removeprefix("www.")
        for source in parsed.company_info_sources
        if urlparse(source).hostname
    ) or "출처 미확인"
    company_info_summary = _clean_text(
        f"[출처: {sources_text}] "
        f"[연봉/성과급] {parsed.salary_and_bonus} / "
        f"[외부 복지] {parsed.external_benefits} / "
        f"[재무] {parsed.financials} / "
        f"[인원/근속] {parsed.employee_growth_and_tenure} / "
        f"[워라밸] {parsed.work_life_balance} / "
        f"[채용빈도] {parsed.hiring_frequency}"
        + (f" / [안내] {parsed.data_discrepancy_note}" if parsed.data_discrepancy_note else ""),
        5000,
    )

    now = datetime.now(timezone.utc)
    checked_date_str = now.astimezone().strftime("%Y.%m.%d")

    job_create = JobCreate(
        company=parsed.company,
        title=parsed.title,
        description=parsed.description,
        content=f"[공고 원문 요약]\n{parsed.description}\n[공고 내 복지] {parsed.official_benefits}\n\n[외부 기업 정보]\n{company_info_summary}"[:20000],
        required_skills=[_clean_text(s, 100) for s in parsed.required_skills if s.strip()],
        required_qualifications=[_clean_text(q, 200) for q in parsed.required_qualifications if q.strip()],
        preferred_qualifications=[_clean_text(p, 200) for p in parsed.preferred_qualifications if p.strip()],
        source_url=payload.url,
        source_checked_at=now,
        company_info=company_info_summary,
        company_info_checked_at=now,
        company_info_status=parsed.company_info_status,
    )

    job = JobResponse(id=str(uuid4()), **job_create.model_dump())
    if user:
        database.insert_job(job.model_dump(mode="json"), user["id"])
    else:
        guest_store.insert("jobs", request.state.guest_id, job.model_dump(mode="json"))

    return JobUrlParseResponse(
        job=job,
        analysis=parsed,
        source_checked_at=checked_date_str,
        company_info_checked_at=checked_date_str,
    )


@router.post(
    "/extract-url",
    response_model=JobUrlExtractResponse,
    summary="공고 URL에서 본문 추출",
)
async def extract_job_from_url(payload: JobUrlExtractRequest) -> JobUrlExtractResponse:
    html, final_url = await _fetch_public_job_page(str(payload.url))
    company, title, description = _extract_job_page_fields(html)
    notice = (
        "공고 본문은 가져왔지만 모집 직무명을 자동으로 확인하지 못했습니다. 직무명을 직접 입력해 주세요."
        if not title
        else "공개된 공고에서 회사명·모집 직무·본문을 가져왔습니다. 입력된 정보를 확인해 주세요."
    )
    return JobUrlExtractResponse(
        company=company,
        title=title,
        description=description,
        source_url=final_url,
        notice=notice,
    )


@router.post(
    "/parse-attachment",
    response_model=JobAttachmentPreview,
    summary="공고 파일에서 입력 정보 자동 추출",
)
async def parse_job_attachment(file: UploadFile = File(...)) -> JobAttachmentPreview:
    text = await _read_job_attachment(file)
    company, title = _suggest_job_fields(text)
    source_url = next(iter(re.findall(r"https?://[^\s<>]+", text)), "").rstrip(").,;]")
    missing = [name for name, value in (("회사명", company), ("직무명", title)) if not value]
    notice = "공고 본문을 입력란에 채웠습니다. 내용을 확인한 뒤 저장해 주세요."
    if missing:
        notice = f"공고 본문을 입력란에 채웠습니다. {', '.join(missing)}은 자동 확인하지 못해 직접 입력해 주세요."
    return JobAttachmentPreview(
        company=company,
        title=title,
        description=text[:5_000],
        source_url=source_url,
        filename=file.filename or "첨부 공고",
        notice=notice,
    )


@router.post(
    "/attach",
    response_model=JobResponse,
    status_code=status.HTTP_201_CREATED,
    summary="공고 파일 또는 입력 내용 저장",
)
async def attach_job(
    request: Request,
    company: str = Form(min_length=1, max_length=150),
    title: str = Form(min_length=1, max_length=150),
    description: str = Form(default="", max_length=5_000),
    source_url: str = Form(default="", max_length=2_000),
    file: UploadFile | None = File(default=None),
    user: dict[str, str] | None = Depends(get_optional_user),
) -> JobResponse:
    attached_text = await _read_job_attachment(file) if file else ""
    combined_description = "\n\n".join(part.strip() for part in (description, attached_text) if part.strip())
    if not combined_description:
        raise HTTPException(status_code=422, detail="공고 URL 설명 또는 공고 파일을 첨부해 주세요.")
    if source_url:
        try:
            source_url = str(HttpUrl(source_url))
        except Exception as exc:
            raise HTTPException(status_code=422, detail="공고 URL 형식을 확인해 주세요.") from exc
    payload = JobCreate(
        company=company.strip(),
        title=title.strip(),
        description=combined_description[:5_000],
        content=combined_description[:20_000],
        source_url=source_url or None,
    )
    job = JobResponse(id=str(uuid4()), **payload.model_dump())
    if user:
        database.insert_job(job.model_dump(mode="json"), user["id"])
    else:
        guest_store.insert("jobs", request.state.guest_id, job.model_dump(mode="json"))
    return job


@router.post(
    "",
    response_model=JobResponse,
    status_code=status.HTTP_201_CREATED,
    summary="채용 공고 등록",
    description="채용 공고를 등록하고 생성된 공고 ID와 정리된 입력 데이터를 반환합니다.",
)
def create_job(
    payload: JobCreate,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> JobResponse:
    job = JobResponse(id=str(uuid4()), **payload.model_dump())
    if user:
        database.insert_job(job.model_dump(mode="json"), user["id"])
    else:
        guest_store.insert("jobs", request.state.guest_id, job.model_dump(mode="json"))
    return job


@router.get("", response_model=list[JobResponse], summary="채용 공고 목록 조회")
def list_jobs(
    user: dict[str, str] | None = Depends(get_optional_user),
) -> list[JobResponse]:
    # Guests may create short-lived records for one analysis/interview, but
    # the saved-posting list belongs to authenticated accounts only.
    records = database.list_jobs(user["id"]) if user else []
    return [_job_response(record) for record in records]


@router.get("/{job_id}", response_model=JobResponse, summary="채용 공고 단건 조회")
def get_job(
    job_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> JobResponse:
    record = (
        database.get_job(job_id, user["id"])
        if user
        else guest_store.get("jobs", request.state.guest_id, job_id)
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="채용 공고를 찾을 수 없습니다.",
        )
    return _job_response(record)


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT, summary="채용 공고 삭제")
def delete_job(
    job_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> Response:
    deleted = (
        database.delete_job(job_id, user["id"])
        if user
        else guest_store.delete("jobs", request.state.guest_id, job_id)
    )
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="채용 공고를 찾을 수 없습니다.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)

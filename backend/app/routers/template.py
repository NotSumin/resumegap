import os
import io
import re
import uuid
import json
import base64
import shutil
import zipfile
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import Response
import docx
from docx.shared import Mm
from docx.oxml.ns import qn
from docx.text.paragraph import Paragraph
import openpyxl

try:
    from openai import OpenAI
except ImportError:
    OpenAI = None

router = APIRouter(prefix="/api/resume", tags=["Resume Template"])

TEMP_DIR = Path("temp_templates")
TEMP_DIR.mkdir(parents=True, exist_ok=True)


def get_soffice_path() -> str:
    soffice_cmd = shutil.which("soffice")
    if soffice_cmd:
        return soffice_cmd

    win_paths = [
        r"C:\Program Files\LibreOffice\program\soffice.exe",
        r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
    ]
    for path in win_paths:
        if os.path.exists(path):
            return path

    raise FileNotFoundError("LibreOffice가 설치되어 있지 않습니다.")


def convert_legacy_to_modern(raw_bytes: bytes, src_ext: str, target_ext: str) -> bytes:
    """구형 오피스 파일(.doc, .xls, .rtf, .odt 등)을 최신 포맷(.docx, .xlsx)으로 자동 변환합니다."""
    uid = uuid.uuid4().hex
    src_path = TEMP_DIR / f"{uid}{src_ext}"
    out_path = TEMP_DIR / f"{uid}.{target_ext}"
    src_path.write_bytes(raw_bytes)

    try:
        soffice_exe = get_soffice_path()
        subprocess.run(
            [
                soffice_exe,
                "--headless",
                "--convert-to",
                target_ext,
                "--outdir",
                str(TEMP_DIR),
                str(src_path),
            ],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        if not out_path.exists():
            raise FileNotFoundError(f"{target_ext} 변환 실패")
        return out_path.read_bytes()
    finally:
        if src_path.exists():
            src_path.unlink(missing_ok=True)
        if out_path.exists():
            out_path.unlink(missing_ok=True)


def get_all_xml_roots(doc) -> list:
    roots = [(doc.element.body, doc.part)]
    for section in doc.sections:
        for hdr in [section.header, section.first_page_header, section.even_page_header]:
            if hdr and hdr._element is not None:
                roots.append((hdr._element, hdr.part))
        for ftr in [section.footer, section.first_page_footer, section.even_page_footer]:
            if ftr and ftr._element is not None:
                roots.append((ftr._element, ftr.part))
    return roots


def insert_or_replace_docx_photo(doc, photo_data_url: str):
    """하단 아이콘(스킬 원형 배지 등)은 건드리지 않고, 상단 프로필 사진 1개만 교체/삽입합니다."""
    if not photo_data_url or not photo_data_url.startswith("data:image"):
        return
    try:
        _, b64_data = photo_data_url.split(",", 1)
        img_bytes = base64.b64decode(b64_data)

        # 1순위: 본문(body) 상단 첫 번째 이미지(blip) 1개만 교체 후 즉시 종료
        for blip in doc.element.body.iter(qn("a:blip")):
            r_id = blip.get(qn("r:embed"))
            if r_id and r_id in doc.part.related_parts:
                part = doc.part.related_parts[r_id]
                if len(part._blob) > 3000:
                    part._blob = img_bytes
                    return

        # 2순위: '사진' 또는 '3X4' 텍스트 칸이 있으면 그곳에 직접 삽입
        for root_el, _ in get_all_xml_roots(doc):
            for p_el in root_el.iter(qn("w:p")):
                full_txt = "".join(t.text or "" for t in p_el.iter(qn("w:t"))).strip().replace(" ", "")
                if full_txt in ["사진", "사진3X4", "사진3x4", "3X4", "3x4", "증명사진"]:
                    p_obj = Paragraph(p_el, doc)
                    for r in p_obj.runs:
                        r.text = ""
                    run = p_obj.add_run()
                    run.add_picture(io.BytesIO(img_bytes), width=Mm(27), height=Mm(35))
                    return
    except Exception as e:
        print(f"[Photo Insert Skipped] {e}")


def clear_sdt_placeholder_flags(doc):
    for root_el, _ in get_all_xml_roots(doc):
        for sdt_pr in root_el.iter(qn("w:sdtPr")):
            plc = sdt_pr.find(qn("w:showingPlcHdr"))
            if plc is not None:
                sdt_pr.remove(plc)


def iter_runs_in_paragraph_excluding_nested_txbx(p_el):
    def _walk(node):
        for child in node:
            if child.tag == qn("w:txbxContent"):
                continue
            if child.tag == qn("w:r"):
                yield child
            else:
                yield from _walk(child)

    yield from _walk(p_el)


def extract_line_segments(doc) -> list[dict]:
    segments = []

    for root_el, _ in get_all_xml_roots(doc):
        for p_el in root_el.iter(qn("w:p")):
            current_runs = []
            for r_el in iter_runs_in_paragraph_excluding_nested_txbx(p_el):
                has_break = (
                    r_el.find(qn("w:br")) is not None
                    or r_el.find(qn("w:tab")) is not None
                    or r_el.find(qn("w:drawing")) is not None
                    or r_el.find(qn("w:pict")) is not None
                )
                t_els = r_el.findall(qn("w:t"))
                text_val = "".join(t.text or "" for t in t_els)

                if has_break:
                    if text_val:
                        current_runs.append({"r_el": r_el, "t_els": t_els, "text": text_val})
                    if current_runs:
                        segments.append({"runs": current_runs, "text": "".join(x["text"] for x in current_runs)})
                        current_runs = []
                    continue

                if t_els:
                    current_runs.append({"r_el": r_el, "t_els": t_els, "text": text_val})

            if current_runs:
                segments.append({"runs": current_runs, "text": "".join(x["text"] for x in current_runs)})

    return segments


def apply_text_to_segment(seg: dict, new_text: str):
    runs = seg["runs"]
    if not runs:
        return

    target_run = runs[0]
    for r in runs:
        if r["text"].strip():
            target_run = r
            break

    for r in runs:
        t_els = r["t_els"]
        if not t_els:
            continue
        if r is target_run:
            t_els[0].text = new_text
            for extra_t in t_els[1:]:
                extra_t.text = ""
        else:
            for t in t_els:
                t.text = ""


def ai_map_segments(slots: dict, resume_data: dict) -> dict:
    """각 슬롯의 길이와 문맥을 분석해 글자 겹침 없이 모든 항목을 정확한 위치에 매핑합니다."""
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key or not OpenAI or not slots:
        return {}

    clean_resume = json.loads(json.dumps(resume_data))
    if clean_resume.get("profile", {}).get("photo"):
        clean_resume["profile"]["photo"] = "(첨부됨)"

    client = OpenAI(api_key=api_key)
    prompt = (
        "너는 지원자가 작성한 [이력서 데이터]를 기업 [원본 양식 슬롯 목록]의 정확한 자리에 글자 겹침 없이 채워 넣는 전문가다.\n"
        "슬롯 목록은 문서 위에서 아래로 추출된 순서다. 각 슬롯의 원래 길이와 문맥을 반드시 지켜라.\n\n"
        "핵심 규칙 (레이아웃 붕괴 방지):\n"
        "1. [제목/라벨 절대 보존]: '프로필', '학력사항', '경력사항', '보유스킬', '주요 프로젝트', '자격사항', '이름', '주소', '이메일', '연락처', '웹사이트' 등 제목과 라벨은 절대 수정하지 마라.\n"
        "2. [인적사항 1줄 맞춤]:\n"
        "   - '홍길동' -> 성명\n"
        "   - '웹디자인/모바일디자인/UI 디자인' -> 희망 직무(예: '설계')\n"
        "   - 주소('서울특별시 서초구 서초대로 301') -> 줄바꿈으로 아래 칸과 겹치지 않게 24자 이내로 간결히 표기(예: '경기도 수원시 권선구 탑동')\n"
        "   - '010-0000-0000' -> 연락처, 'jobkorea@jobkorea.co.kr' -> 이메일, 'www.jobkorea.co.kr' -> ''\n"
        "3. [학력사항 (기간과 학교명 1:1 매칭)]:\n"
        "   - 양식의 학력 예시 3줄('2015.02 ~ 2012.05' / '00 고등학교 (문과)' 등)을 지원자의 학력(educations) 최근순(대학원 -> 대학교 -> 고등학교)으로 각각 [기간 슬롯]과 [학교명/전공 슬롯]에 정확히 짝지어 넣어라.\n"
        "   - 예: 기간 슬롯엔 '2020.03 ~ 2022.02', 학교명 슬롯엔 '고려사이버대학원 (기계제어공학 · 졸업)'\n"
        "4. [경력사항 & 주요 프로젝트]:\n"
        "   - 지원자 경력(careers)이 1건이면 첫 번째 경력 슬롯('2016.02 ~ 2012.05' / '잡코리아 | 디자인팀(사원)')에 지원자 경력을 넣고, 남는 2·3번째 가짜 경력 슬롯과 주요 프로젝트 예시('취업프로젝트 | PM')는 반드시 빈 문자열(\"\")로 비워라.\n"
        "5. [보유스킬 원형 배지 길이 엄수]:\n"
        "   - '포토샵', '일러스트', '인디자인' 같은 3~5글자 원형 배지 슬롯에는 지원자 보유기술 중 짧은 이름(예: 'AutoCAD')만 넣고, 남는 배지는 빈 문자열(\"\")로 비워라. 절대 긴 단어를 좁은 도형에 넣지 마라.\n"
        "6. [자격증 섹션 정확한 매핑]:\n"
        "   - '0000.00'과 '자격증명 (발행기관)' 쌍이 있는 슬롯에는 지원자의 자격증(certificates) 취득일('2019.05')과 '기계설계산업기사 (한국산업인력공단)' 형식으로 순서대로 채워 넣어라.\n"
        "7. 변경할 슬롯 ID와 새 텍스트만 JSON 객체({\"슬롯ID\": \"새 텍스트\"})로 반환해라.\n\n"
        f"[지원자 이력서 데이터]\n{json.dumps(clean_resume, ensure_ascii=False)}\n\n"
        f"[원본 양식 슬롯 목록]\n{json.dumps(slots, ensure_ascii=False)}"
    )

    res = client.chat.completions.create(
        model="gpt-4o",
        messages=[{"role": "user", "content": prompt}],
        response_format={"type": "json_object"},
        temperature=0.05,
    )
    return json.loads(res.choices[0].message.content or "{}")


def fill_native_docx(file_bytes: bytes, resume_data: dict) -> bytes:
    doc = docx.Document(io.BytesIO(file_bytes))

    photo = resume_data.get("profile", {}).get("photo", "")
    insert_or_replace_docx_photo(doc, photo)

    segments = extract_line_segments(doc)
    slots = {}
    seg_map = {}

    for idx, seg in enumerate(segments):
        txt = seg["text"].strip()
        if txt and txt not in ["사진", "사진 3X4", "3X4"]:
            slot_id = f"s_{idx}"
            slots[slot_id] = seg["text"]
            seg_map[slot_id] = seg

    mapped = ai_map_segments(slots, resume_data)
    for slot_id, new_val in mapped.items():
        if slot_id in seg_map:
            apply_text_to_segment(seg_map[slot_id], str(new_val))

    clear_sdt_placeholder_flags(doc)

    out_stream = io.BytesIO()
    doc.save(out_stream)
    return out_stream.getvalue()
def fill_native_xlsx(file_bytes: bytes, resume_data: dict) -> bytes:
    wb = openpyxl.load_workbook(io.BytesIO(file_bytes))
    sheet = wb.active

    slots = {}
    for row in sheet.iter_rows(max_row=80, max_col=25):
        for cell in row:
            if cell.value is not None and str(cell.value).strip():
                slots[cell.coordinate] = str(cell.value).strip()

    mapped = ai_map_segments(slots, resume_data)
    for coord, new_val in mapped.items():
        try:
            sheet[coord].value = new_val
        except Exception:
            pass

    out_stream = io.BytesIO()
    wb.save(out_stream)
    return out_stream.getvalue()


def fill_native_hwpx(file_bytes: bytes, resume_data: dict) -> bytes:
    in_zip = zipfile.ZipFile(io.BytesIO(file_bytes), "r")
    out_buf = io.BytesIO()
    out_zip = zipfile.ZipFile(out_buf, "w", zipfile.ZIP_DEFLATED)

    for item in in_zip.infolist():
        data = in_zip.read(item.filename)
        if item.filename.startswith("Contents/section") and item.filename.endswith(".xml"):
            root = ET.fromstring(data)
            slots = {}
            t_nodes = {}
            for idx, el in enumerate(root.iter()):
                if el.tag.endswith("}t") and el.text and el.text.strip():
                    sid = f"h_{idx}"
                    slots[sid] = el.text
                    t_nodes[sid] = el

            mapped = ai_map_segments(slots, resume_data)
            for sid, new_val in mapped.items():
                if sid in t_nodes:
                    t_nodes[sid].text = str(new_val)

            data = ET.tostring(root, encoding="utf-8", xml_declaration=True)
        out_zip.writestr(item, data)

    in_zip.close()
    out_zip.close()
    return out_buf.getvalue()


@router.post("/fill-native-template")
async def fill_native_template(
    file: UploadFile = File(...),
    resume_data: str = Form(...)
):
    """구형(.doc, .xls) 및 신형(.docx, .xlsx, .hwpx) 모든 기업 양식을 분석해 작성된 파일을 반환합니다."""
    try:
        parsed_data = json.loads(resume_data)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="유효하지 않은 이력서 데이터입니다.")

    raw_bytes = await file.read()
    filename = file.filename or "resume_template.docx"
    stem = Path(filename).stem
    ext = Path(filename).suffix.lower()

    try:
        if ext in [".doc", ".rtf", ".odt"]:
            modern_bytes = convert_legacy_to_modern(raw_bytes, ext, "docx")
            output_bytes = fill_native_docx(modern_bytes, parsed_data)
            out_filename = f"filled_{stem}.docx"
            media_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

        elif ext == ".docx":
            output_bytes = fill_native_docx(raw_bytes, parsed_data)
            out_filename = f"filled_{filename}"
            media_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

        elif ext == ".xls":
            modern_bytes = convert_legacy_to_modern(raw_bytes, ext, "xlsx")
            output_bytes = fill_native_xlsx(modern_bytes, parsed_data)
            out_filename = f"filled_{stem}.xlsx"
            media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

        elif ext == ".xlsx":
            output_bytes = fill_native_xlsx(raw_bytes, parsed_data)
            out_filename = f"filled_{filename}"
            media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

        elif ext == ".hwpx":
            output_bytes = fill_native_hwpx(raw_bytes, parsed_data)
            out_filename = f"filled_{filename}"
            media_type = "application/haansofthwpx"

        else:
            output_bytes = raw_bytes
            out_filename = f"filled_{filename}"
            media_type = "application/octet-stream"

        return Response(
            content=output_bytes,
            media_type=media_type,
            headers={"Content-Disposition": f'attachment; filename="{out_filename}"'},
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"원본 양식 작성 중 오류 발생: {str(e)}")


def extract_preview_lines(filename: str, raw_bytes: bytes) -> list[str]:
    """구형(.doc, .xls) 및 신형(.docx, .xlsx, .hwpx) 모든 확장자에서 미리보기용 텍스트 구조를 추출합니다."""
    ext = Path(filename or "").suffix.lower()
    lines = []

    if ext in [".doc", ".rtf", ".odt"]:
        raw_bytes = convert_legacy_to_modern(raw_bytes, ext, "docx")
        ext = ".docx"
    elif ext == ".xls":
        raw_bytes = convert_legacy_to_modern(raw_bytes, ext, "xlsx")
        ext = ".xlsx"

    if ext == ".docx":
        doc = docx.Document(io.BytesIO(raw_bytes))
        for seg in extract_line_segments(doc):
            if seg["text"].strip():
                lines.append(seg["text"].strip())
    elif ext == ".xlsx":
        wb = openpyxl.load_workbook(io.BytesIO(raw_bytes), data_only=True)
        for row in wb.active.iter_rows(max_row=80, max_col=20, values_only=True):
            vals = [str(v).strip() for v in row if v is not None and str(v).strip()]
            if vals:
                lines.append(" | ".join(vals))
    elif ext == ".hwpx":
        with zipfile.ZipFile(io.BytesIO(raw_bytes), "r") as zf:
            for name in zf.namelist():
                if name.startswith("Contents/section") and name.endswith(".xml"):
                    root = ET.fromstring(zf.read(name))
                    for el in root.iter():
                        if el.tag.endswith("}t") and el.text and el.text.strip():
                            lines.append(el.text.strip())
    else:
        lines.append(raw_bytes.decode("utf-8", errors="ignore")[:5000])
    return lines


@router.post("/parse-custom-template")
async def parse_custom_template(
    file: UploadFile = File(...),
    resume_data: str = Form(...)
):
    """기업 양식 업로드 시 순수 HTML 미리보기만 생성합니다."""
    try:
        user_resume = json.loads(resume_data)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="유효하지 않은 이력서 데이터입니다.")

    clean_resume = json.loads(json.dumps(user_resume))
    if clean_resume.get("profile", {}).get("photo"):
        clean_resume["profile"]["photo"] = "{{USER_PHOTO}}"

    raw_bytes = await file.read()
    extracted_lines = extract_preview_lines(file.filename or "", raw_bytes)

    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key or not OpenAI:
        raise HTTPException(status_code=500, detail="OPENAI_API_KEY가 설정되어 있지 않습니다.")

    client = OpenAI(api_key=api_key)
    prompt = (
        "너는 HTML 코드 생성기다. 한국어 인사말이나 설명 문장을 절대 쓰지 말고, 오직 <div 로 시작해서 </div> 로 끝나는 순수 HTML 코드만 출력해라.\n"
        "아래 [기업 양식 구조]의 섹션 순서와 표/단 구성에 맞춰 [지원자 실제 이력서 데이터]를 채워 넣은 깔끔한 이력서 HTML을 작성해라.\n"
        "- 최상위 컨테이너: <div style=\"width:100%; background:#ffffff; color:#111111; font-size:12px; line-height:1.5;\">\n"
        "- 증명사진 위치에는 <img src=\"{{USER_PHOTO}}\" style=\"width:100px; height:130px; object-fit:cover; border:1px solid #cbd5e1;\" /> 를 넣어라.\n"
        "- 모든 텍스트 요소에 contenteditable=\"true\" 속성을 부여해라.\n\n"
        f"[기업 양식 구조]\n{chr(10).join(extracted_lines)[:6000]}\n\n"
        f"[지원자 실제 이력서 데이터]\n{json.dumps(clean_resume, ensure_ascii=False)}"
    )

    res = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.05,
    )
    raw_text = (res.choices[0].message.content or "").strip()

    start_idx = raw_text.find("<")
    end_idx = raw_text.rfind(">")
    if start_idx != -1 and end_idx != -1 and end_idx > start_idx:
        html_output = raw_text[start_idx : end_idx + 1]
    else:
        html_output = f"<div>{raw_text}</div>"

    return {"html": html_output}

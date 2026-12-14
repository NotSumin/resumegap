import os
import io
import uuid
import json
import zlib
import time
import base64
import shutil
import struct
import zipfile
import asyncio
import subprocess
from urllib.parse import quote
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
    import olefile
except ImportError:  # Optional unless a legacy .hwp file is being processed.
    olefile = None
try:
    import fitz  # PyMuPDF
except ImportError:
    fitz = None
import httpx
from openai import OpenAI
from dotenv import load_dotenv
try:
    import pythoncom
    import win32com.client
except ImportError:
    pythoncom = None
    win32com = None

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


def convert_file_via_soffice(raw_bytes: bytes, src_ext: str, target_ext: str) -> bytes:
    uid = uuid.uuid4().hex
    src_path = TEMP_DIR / f"{uid}{src_ext}"
    out_path = TEMP_DIR / f"{uid}.{target_ext}"
    src_path.write_bytes(raw_bytes)
    try:
        soffice_exe = get_soffice_path()
        subprocess.run(
            [soffice_exe, "--headless", "--convert-to", target_ext, "--outdir", str(TEMP_DIR), str(src_path)],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=30,
        )
        if not out_path.exists():
            raise FileNotFoundError(f"{target_ext} 변환 실패")
        return out_path.read_bytes()
    finally:
        if src_path.exists():
            src_path.unlink(missing_ok=True)
        if out_path.exists():
            out_path.unlink(missing_ok=True)
def call_gemini_json(prompt: str) -> dict:
    load_dotenv(override=True)
    gemini_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    openai_key = (os.getenv("OPENAI_API_KEY") or "").strip()

    host = "".join(["https://", "generativelanguage", ".", "googleapis.com"])
    candidate_models = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest"]

    timeout_cfg = httpx.Timeout(connect=10.0, read=45.0, write=10.0, pool=10.0)
    last_err = ""

    if gemini_key:
        with httpx.Client(timeout=timeout_cfg, verify=False) as client:
            for model_name in candidate_models:
                payload = {
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "temperature": 0.05,
                        "responseMimeType": "application/json",
                    },
                }
                if "2.5" in model_name:
                    payload["generationConfig"]["thinkingConfig"] = {"thinkingBudget": 0}

                endpoint = f"{host}/v1beta/models/{model_name}:generateContent?key={gemini_key}"
                try:
                    print(f">>> [Gemini 호출] 모델: {model_name} (프롬프트 길이: {len(prompt)}자)", flush=True)
                    resp = client.post(endpoint, json=payload)
                    if resp.status_code == 200:
                        text_out = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                        return json.loads(text_out or "{}")
                    last_err = f"({resp.status_code}) {resp.text[:250]}"
                    if resp.status_code in (429, 503):
                        time.sleep(1.5)
                        continue
                    if resp.status_code != 404:
                        break
                except httpx.TimeoutException:
                    last_err = f"{model_name} 응답 시간 초과"
                    continue
                except Exception as exc:
                    last_err = str(exc)
                    break

    if openai_key:
        try:
            print(">>> [AI 폴백] Gemini 일시 과부하로 OpenAI(gpt-6-luna) 호출 시도", flush=True)
            oa_client = OpenAI(api_key=openai_key, timeout=30.0)
            oa_resp = oa_client.chat.completions.create(
                model="gpt-6-luna",
                reasoning_effort="low",
                response_format={"type": "json_object"},
                messages=[{"role": "user", "content": prompt}],
            )
            return json.loads(oa_resp.choices[0].message.content or "{}")
        except Exception as oa_exc:
            last_err = f"Gemini 실패({last_err}) / OpenAI 실패({oa_exc})"

    raise HTTPException(status_code=500, detail=f"AI 양식 매핑 호출 실패: {last_err}")


def ai_map_inplace_slots(slots: dict, resume_data: dict) -> dict:
    if not slots:
        return {}

    # 150개 제한 때문에 엑셀 하단 학력/경력/자격증이 잘리던 문제 해결 (최대 450개)
    filtered_slots = {
        k: v for k, v in list(slots.items())[:450]
        if v == "(빈칸)" or len(str(v)) <= 45
    }
    if not filtered_slots:
        return {}

    clean_resume = json.loads(json.dumps(resume_data))
    if clean_resume.get("profile", {}).get("photo"):
        clean_resume["profile"]["photo"] = "(첨부됨)"

    prompt = (
        "너는 기업 입사지원서 원본 양식 파일 내부의 칸(슬롯)에 [지원자 이력서 데이터]를 정확히 기입하는 전문가다.\n"
        "아래 [원본 양식 슬롯 목록]은 표의 행(위->아래)과 열(왼쪽->오른쪽) 순서대로 추출된 셀 목록이다.\n\n"
        "절대 규칙:\n"
        "1. [고정 라벨 보호]: '이력서', '입사지원서', '성명', '생년월일', '연락처', '휴대폰', '이메일', '주소', '학력', '기간', '학교명', '학교', '전공', '학점', '입학년도', '졸업년도', '졸업여부', '경력', '근무처', '회사명', '직위', '직급', '담당업무', '고용형태', '자격증', '날짜', '점수/급수', '발급기관', '대외활동' 등 표의 제목/항목명 라벨은 절대 수정하지 마라.\n"
        "2. [입력칸 & 괄호 안내문 덮어쓰기]:\n"
        "   - 라벨 바로 오른쪽 또는 아래의 '(빈칸)' 슬롯뿐만 아니라, '(한글)', '(영문)', '00 고등학교', '홍길동' 같은 입력 안내 문구 슬롯도 반드시 지원자의 실제 값으로 덮어써라.\n"
        "   - 표의 열 헤더(예: 기간 | 학교명 | 전공 | 입학년도 | 졸업년도 | 졸업여부) 순서를 정확히 따져 각 데이터가 자기 열(Column) 아래의 칸에 들어가도록 매핑하라. 한 칸씩 밀리면 절대 안 된다.\n"
        "   - 지원자 데이터의 학력(educations), 경력(careers), 자격증(certificates), 대외활동(activities), 보유기술(programSkills)을 빠짐없이 모두 기입하라.\n"
        "3. [남는 빈칸 유지]: 지원자 데이터가 없는 여분의 '(빈칸)'은 반환하지 마라. '(영문)' 등 입력 안내 문구만 남을 경우 빈 문자열(\"\")로 비워라.\n"
        "4. 반드시 수정할 슬롯 ID와 새 텍스트만 JSON 객체({\"슬롯ID\": \"새 텍스트\"})로 반환해라.\n\n"
        f"[지원자 이력서 데이터]\n{json.dumps(clean_resume, ensure_ascii=False)}\n\n"
        f"[원본 양식 슬롯 목록]\n{json.dumps(filtered_slots, ensure_ascii=False)}"
    )
    return call_gemini_json(prompt)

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
    """원본 양식 내 기존 샘플 이미지(3KB 초과)를 교체하거나 '사진' 셀에 증명사진을 직접 삽입합니다."""
    if not photo_data_url or not photo_data_url.startswith("data:image"):
        return
    try:
        _, b64_data = photo_data_url.split(",", 1)
        img_bytes = base64.b64decode(b64_data)

        for blip in doc.element.body.iter(qn("a:blip")):
            r_id = blip.get(qn("r:embed"))
            if r_id and r_id in doc.part.related_parts:
                part = doc.part.related_parts[r_id]
                if len(part._blob) > 3000:
                    part._blob = img_bytes
                    return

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


def fill_native_docx_inplace(file_bytes: bytes, resume_data: dict) -> bytes:
    """원본 .docx 파일의 표 셀과 문단 구조를 단 1mm도 바꾸지 않고 빈칸/예시칸에만 직접 값을 채웁니다."""
    doc = docx.Document(io.BytesIO(file_bytes))
    insert_or_replace_docx_photo(doc, resume_data.get("profile", {}).get("photo", ""))

    slots = {}
    targets = {}
    idx = 0

    seen_tc = set()
    for root_el, _ in get_all_xml_roots(doc):
        for tc_el in root_el.iter(qn("w:tc")):
            if id(tc_el) in seen_tc:
                continue
            seen_tc.add(id(tc_el))
            txt = "".join(t.text or "" for t in tc_el.iter(qn("w:t"))).strip()
            if txt in ["사진", "사진 3X4", "3X4"]:
                continue
            sid = f"c_{idx}"
            slots[sid] = txt if txt else "(빈칸)"
            targets[sid] = ("tc", tc_el)
            idx += 1

    for root_el, _ in get_all_xml_roots(doc):
        for p_el in root_el.iter(qn("w:p")):
            parent = p_el.getparent()
            in_tc = False
            while parent is not None:
                if parent.tag == qn("w:tc"):
                    in_tc = True
                    break
                parent = parent.getparent()
            if in_tc:
                continue

            txt = "".join(t.text or "" for t in p_el.iter(qn("w:t"))).strip()
            if txt and txt not in ["사진", "사진 3X4", "3X4"]:
                sid = f"p_{idx}"
                slots[sid] = txt
                targets[sid] = ("p", p_el)
                idx += 1

    mapped = ai_map_inplace_slots(slots, resume_data)

    for sid, new_val in mapped.items():
        if sid not in targets:
            continue
        kind, el = targets[sid]
        p_els = list(el.iter(qn("w:p"))) if kind == "tc" else [el]
        if not p_els:
            continue

        first_p = Paragraph(p_els[0], doc)
        if first_p.runs:
            first_p.runs[0].text = str(new_val)
            for r in first_p.runs[1:]:
                r.text = ""
        else:
            first_p.text = str(new_val)

        for extra_p_el in p_els[1:]:
            extra_p = Paragraph(extra_p_el, doc)
            for r in extra_p.runs:
                r.text = ""

    for root_el, _ in get_all_xml_roots(doc):
        for sdt_pr in root_el.iter(qn("w:sdtPr")):
            plc = sdt_pr.find(qn("w:showingPlcHdr"))
            if plc is not None:
                sdt_pr.remove(plc)

    out_stream = io.BytesIO()
    doc.save(out_stream)
    return out_stream.getvalue()
def fill_native_xlsx_inplace(file_bytes: bytes, resume_data: dict) -> bytes:
    """원본 .xlsx 시트의 셀 병합/너비/서식을 유지하며 빈칸과 예시칸에만 직접 값을 채웁니다."""
    wb = openpyxl.load_workbook(io.BytesIO(file_bytes))
    sheet = wb.active

    merged_skips = set()
    for m_range in sheet.merged_cells.ranges:
        for r in range(m_range.min_row, m_range.max_row + 1):
            for c in range(m_range.min_col, m_range.max_col + 1):
                if (r, c) != (m_range.min_row, m_range.min_col):
                    merged_skips.add((r, c))

    slots = {}
    for row in sheet.iter_rows(max_row=70, max_col=20):
        for cell in row:
            if (cell.row, cell.column) in merged_skips:
                continue
            val = str(cell.value).strip() if cell.value is not None else ""
            slots[cell.coordinate] = val if val else "(빈칸)"

    mapped = ai_map_inplace_slots(slots, resume_data)
    for coord, new_val in mapped.items():
        try:
            sheet[coord].value = str(new_val)
        except Exception:
            pass

    out_stream = io.BytesIO()
    wb.save(out_stream)
    return out_stream.getvalue()


def fill_native_hwpx_inplace(file_bytes: bytes, resume_data: dict) -> bytes:
    """원본 .hwpx 압축 내부의 section XML 문단 텍스트를 직접 채워 원본 .hwpx로 반환합니다."""
    in_zip = zipfile.ZipFile(io.BytesIO(file_bytes), "r")
    out_buf = io.BytesIO()
    out_zip = zipfile.ZipFile(out_buf, "w", zipfile.ZIP_DEFLATED)

    for item in in_zip.infolist():
        data = in_zip.read(item.filename)
        if item.filename.startswith("Contents/section") and item.filename.endswith(".xml"):
            root = ET.fromstring(data)
            slots = {}
            p_nodes = {}
            idx = 0
            for el in root.iter():
                if el.tag.endswith("}p"):
                    t_list = [c for c in el.iter() if c.tag.endswith("}t")]
                    txt = "".join(t.text or "" for t in t_list).strip()
                    sid = f"hp_{idx}"
                    slots[sid] = txt if txt else "(빈칸)"
                    p_nodes[sid] = (el, t_list)
                    idx += 1

            mapped = ai_map_inplace_slots(slots, resume_data)
            for sid, new_val in mapped.items():
                if sid not in p_nodes:
                    continue
                p_el, t_list = p_nodes[sid]
                if t_list:
                    t_list[0].text = str(new_val)
                    for extra_t in t_list[1:]:
                        extra_t.text = ""
                else:
                    ns_prefix = p_el.tag.split("}")[0] + "}" if "}" in p_el.tag else ""
                    run_el = ET.SubElement(p_el, f"{ns_prefix}run")
                    t_el = ET.SubElement(run_el, f"{ns_prefix}t")
                    t_el.text = str(new_val)

            data = ET.tostring(root, encoding="utf-8", xml_declaration=True)
        out_zip.writestr(item, data)

    in_zip.close()
    out_zip.close()
    return out_buf.getvalue()
def _fill_hwp_via_com(hwp_bytes: bytes, resume_data: dict, export_pdf: bool = False) -> bytes:
    """한컴오피스 COM 엔진을 사용해 .hwp 원본의 빈칸과 예시를 찾아 기입하고 .hwp 또는 .pdf로 반환합니다."""
    if olefile is None or pythoncom is None or win32com is None:
        raise RuntimeError(".hwp 파일 처리에 필요한 olefile 및 Windows COM 패키지가 설치되어 있지 않습니다.")
    in_ole = olefile.OleFileIO(io.BytesIO(hwp_bytes))
    header = in_ole.openstream("FileHeader").read()
    is_compressed = (header[36] & 1) == 1

    slots = {}
    slot_idx = 0
    for sec in sorted([s for s in in_ole.listdir() if s[0] == "BodyText" and s[1].startswith("Section")]):
        raw = in_ole.openstream(sec).read()
        data = bytearray(zlib.decompress(raw, -15) if is_compressed else raw)
        pos = 0
        while pos + 4 <= len(data):
            rec_header = struct.unpack("<I", data[pos : pos + 4])[0]
            rec_tag = rec_header & 0x3FF
            rec_len = (rec_header >> 20) & 0xFFF
            hdr_size = 4
            if rec_len == 0xFFF:
                if pos + 8 > len(data):
                    break
                rec_len = struct.unpack("<I", data[pos + 4 : pos + 8])[0]
                hdr_size = 8
            payload_start = pos + hdr_size
            payload_end = payload_start + rec_len
            if payload_end > len(data) or payload_end <= pos:
                break

            if rec_tag == 67:  # HWPTAG_PARA_TEXT
                payload = data[payload_start:payload_end]
                chars = []
                i = 0
                while i + 1 < len(payload):
                    code = struct.unpack("<H", payload[i : i + 2])[0]
                    if code in (1, 2, 3, 11, 12, 14, 15, 16, 17, 18, 21, 22, 23):
                        i += 16
                    elif code in (4, 5, 6, 7, 8, 9, 19, 20):
                        i += 8
                    elif code >= 32:
                        chars.append(chr(code))
                        i += 2
                    else:
                        i += 2
                txt = "".join(chars).strip()
                if txt not in ["사진"]:
                    slots[f"b_{slot_idx}"] = txt if txt else "(빈칸)"
                    slot_idx += 1
            pos = payload_end
    in_ole.close()

    mapped = ai_map_inplace_slots(slots, resume_data)

    pythoncom.CoInitialize()
    uid = uuid.uuid4().hex
    src_hwp = TEMP_DIR / f"{uid}.hwp"
    out_pdf = TEMP_DIR / f"{uid}.pdf"
    src_hwp.write_bytes(hwp_bytes)

    try:
        hwp = win32com.client.gencache.EnsureDispatch("HWPFrame.HwpObject")
        hwp.RegisterModule("FilePathCheckDLL", "FilePathCheckerModule")
        hwp.Open(str(src_hwp), "HWP", "forceopen:true")

        hwp.Run("MoveDocBegin")
        current_idx = 0
        max_loops = 1000
        while max_loops > 0:
            max_loops -= 1
            hwp.Run("MoveParaBegin")
            hwp.Run("MoveSelParaEnd")
            sel_text = (hwp.GetTextFile("TEXT", "saveblock") or "").strip()

            if sel_text != "사진":
                sid = f"b_{current_idx}"
                if sid in mapped:
                    new_val = str(mapped[sid])
                    hwp.Run("Delete")
                    if new_val:
                        act = hwp.CreateAction("InsertText")
                        pset = act.CreateSet()
                        pset.SetItem("Text", new_val)
                        act.Execute(pset)
                else:
                    hwp.Run("Cancel")
                current_idx += 1
            else:
                hwp.Run("Cancel")

            prev_pos = hwp.GetPos()
            hwp.Run("MoveDown")
            if hwp.GetPos() == prev_pos:
                break

        if export_pdf:
            hwp.SaveAs(str(out_pdf), "PDF")
            hwp.Quit()
            return out_pdf.read_bytes()
        else:
            hwp.SaveAs(str(src_hwp), "HWP")
            hwp.Quit()
            return src_hwp.read_bytes()
    finally:
        src_hwp.unlink(missing_ok=True)
        out_pdf.unlink(missing_ok=True)
        pythoncom.CoUninitialize()


def fill_native_hwp_inplace(file_bytes: bytes, resume_data: dict) -> bytes:
    """구형 바이너리 .hwp(HWP 5.0)의 표/레이아웃은 유지한 채 텍스트만 기입해 실제 .hwp로 반환합니다."""
    return _fill_hwp_via_com(file_bytes, resume_data, export_pdf=False)
def build_filled_native_file(filename: str, raw_bytes: bytes, parsed_data: dict) -> tuple[bytes, str, str]:
    """모든 확장자의 기업 양식을 새 문서로 만들지 않고 원본 양식 그대로 채워 반환합니다."""
    stem = Path(filename or "resume").stem
    ext = Path(filename or ".docx").suffix.lower()

    if ext in [".doc", ".rtf", ".odt"]:
        modern_bytes = convert_file_via_soffice(raw_bytes, ext, "docx")
        output_bytes = fill_native_docx_inplace(modern_bytes, parsed_data)
        return output_bytes, f"filled_{stem}.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

    if ext == ".docx":
        output_bytes = fill_native_docx_inplace(raw_bytes, parsed_data)
        return output_bytes, f"filled_{filename}", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

    if ext == ".xls":
        modern_bytes = convert_file_via_soffice(raw_bytes, ext, "xlsx")
        output_bytes = fill_native_xlsx_inplace(modern_bytes, parsed_data)
        return output_bytes, f"filled_{stem}.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

    if ext == ".xlsx":
        output_bytes = fill_native_xlsx_inplace(raw_bytes, parsed_data)
        return output_bytes, f"filled_{filename}", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

    if ext == ".hwpx":
        output_bytes = fill_native_hwpx_inplace(raw_bytes, parsed_data)
        return output_bytes, f"filled_{filename}", "application/haansofthwpx"

    if ext == ".hwp":
        output_bytes = fill_native_hwp_inplace(raw_bytes, parsed_data)
        return output_bytes, f"filled_{filename}", "application/x-hwp"

    return raw_bytes, f"filled_{filename}", "application/octet-stream"


@router.post("/fill-native-template")
async def fill_native_template(
    file: UploadFile = File(...),
    resume_data: str = Form(...)
):
    try:
        parsed_data = json.loads(resume_data)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="유효하지 않은 이력서 데이터입니다.")

    raw_bytes = await file.read()
    try:
        output_bytes, out_filename, media_type = await asyncio.to_thread(
            build_filled_native_file, file.filename or "resume_template.docx", raw_bytes, parsed_data
        )
        encoded_filename = quote(out_filename)
        suffix = Path(out_filename).suffix
        return Response(
            content=output_bytes,
            media_type=media_type,
            headers={
                "Content-Disposition": f'attachment; filename="filled_resume{suffix}"; filename*=UTF-8\'\'{encoded_filename}'
            },
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"원본 양식 작성 중 오류 발생: {str(e)}")
@router.post("/parse-custom-template")
async def parse_custom_template(
    file: UploadFile = File(...),
    resume_data: str = Form(...)
):
    try:
        parsed_data = json.loads(resume_data)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="유효하지 않은 이력서 데이터입니다.")

    raw_bytes = await file.read()
    filename = file.filename or "resume_template.docx"
    ext = Path(filename).suffix.lower()
    print(f">>> [템플릿 1/3] 양식 수신: {filename} ({len(raw_bytes)} bytes)", flush=True)

    try:
        if ext == ".hwp":
            # .hwp는 한컴오피스 엔진으로 직접 채우고 PDF로 출력하여 미리보기 글자 깨짐 방지
            pdf_bytes = await asyncio.to_thread(_fill_hwp_via_com, raw_bytes, parsed_data, True)
            print(">>> [템플릿 2/3] HWP 기입 및 PDF 변환 완료", flush=True)
        else:
            filled_bytes, out_filename, _ = await asyncio.to_thread(
                build_filled_native_file, filename, raw_bytes, parsed_data
            )
            filled_ext = Path(out_filename).suffix.lower()
            print(f">>> [템플릿 2/3] 데이터 채우기 완료: {out_filename}", flush=True)

            if filled_ext == ".pdf":
                pdf_bytes = filled_bytes
            else:
                pdf_bytes = await asyncio.to_thread(
                    convert_file_via_soffice, filled_bytes, filled_ext, "pdf"
                )
            print(">>> [템플릿 3/3] PDF 변환 완료 -> 이미지 렌더링 시작", flush=True)

        if fitz is None:
            raise RuntimeError("PDF 미리보기에 PyMuPDF 패키지(pymupdf)가 필요합니다.")
        pdf_doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        pages_b64 = []
        # 빈 서식으로 인해 수백 페이지가 생성되어 멈추는 것을 방지 (최대 10페이지)
        for i, page in enumerate(pdf_doc):
            if i >= 10:
                break
            pix = page.get_pixmap(dpi=150)
            pages_b64.append(base64.b64encode(pix.tobytes("png")).decode("utf-8"))
        pdf_doc.close()

        print(f">>> [템플릿 완료] 총 {len(pages_b64)}페이지 렌더링 반환", flush=True)
        return {"pages": pages_b64}
    except Exception as e:
        print(f">>> [템플릿 에러] {e}", flush=True)
        raise HTTPException(status_code=500, detail=f"실제 양식 미리보기 생성 중 오류 발생: {str(e)}")




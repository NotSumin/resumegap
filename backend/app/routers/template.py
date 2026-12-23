import os
import io
import uuid
import json
import hmac
import hashlib
import re
import zlib
import time
import base64
import shutil
import struct
import zipfile
import asyncio
import subprocess
from urllib.parse import quote
from urllib.parse import urlsplit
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
except ModuleNotFoundError:
    # OLE2 support is only needed when a legacy .hwp file is uploaded.
    # Keep the API available for normal DOCX/PDF and interview features when
    # that optional parser is not installed.
    olefile = None
import fitz  # PyMuPDF
import httpx
from openai import OpenAI
from dotenv import load_dotenv
from openpyxl.drawing.image import Image as XLImage
import logging


router = APIRouter(prefix="/api/resume", tags=["Resume Template"])
logger = logging.getLogger(__name__)


def _require_olefile() -> None:
    if olefile is None:
        raise HTTPException(
            status_code=503,
            detail="한글(.hwp) 파일 처리를 위해 olefile 패키지를 설치해 주세요.",
        )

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

    logger.error("AI template mapping failed: %s", last_err)
    raise HTTPException(status_code=500, detail=f"AI 양식 매핑 호출 실패: {last_err}")


def ai_map_inplace_slots(slots: dict, resume_data: dict) -> dict:
    if not slots:
        return {}

    filtered_slots = {
        k: v for k, v in list(slots.items())[:450]
        if v == "(빈칸)" or len(str(v)) <= 45
    }
    if not filtered_slots:
        return {}

    clean_resume = json.loads(json.dumps(resume_data))
    if clean_resume.get("profile", {}).get("photo"):
        clean_resume["profile"]["photo"]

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
    """원본 .docx 내 샘플 이미지, 표 셀, 또는 도형/텍스트 상자(인크루트 양식 등)에 증명사진을 삽입합니다."""
    if not photo_data_url or not photo_data_url.startswith("data:image"):
        print(f">>> [DOCX 사진 스킵] photo 데이터 없음 (길이: {len(photo_data_url or '')})", flush=True)
        return
    try:
        _, b64_data = photo_data_url.split(",", 1)
        img_bytes = base64.b64decode(b64_data)

        # 1순위: 실제 샘플 인물 사진 이미지(15KB 초과)가 있는 경우에만 교체 (작은 아이콘/테두리 더미 이미지 제외)
        for blip in doc.element.body.iter(qn("a:blip")):
            r_id = blip.get(qn("r:embed"))
            if r_id and r_id in doc.part.related_parts:
                part = doc.part.related_parts[r_id]
                if len(part._blob) > 15000:
                    part._blob = img_bytes
                    print(">>> [DOCX 사진 성공] 1순위 기존 샘플 사진 교체", flush=True)
                    return

        # 2순위: 표 셀(w:tc) 전체 텍스트가 '사진' 관련 문구인 경우 해당 셀에 삽입
        for root_el, _ in get_all_xml_roots(doc):
            for tc_el in root_el.iter(qn("w:tc")):
                tc_txt = "".join(t.text or "" for t in tc_el.iter(qn("w:t"))).strip().replace(" ", "").replace("(", "").replace(")", "")
                if tc_txt in ["사진", "사진3X4", "사진3x4", "3X4", "3x4", "증명사진", "반명함판"]:
                    p_els = list(tc_el.iter(qn("w:p")))
                    if p_els:
                        p_obj = Paragraph(p_els[0], doc)
                        for r in p_obj.runs:
                            r.text = ""
                        for extra_p in p_els[1:]:
                            for r in Paragraph(extra_p, doc).runs:
                                r.text = ""
                        run = p_obj.add_run()
                        run.add_picture(io.BytesIO(img_bytes), width=Mm(27), height=Mm(35))
                        print(">>> [DOCX 사진 성공] 2순위 '사진' 표 셀 삽입", flush=True)
                        return

        # 3순위: 중첩 표(w:tbl)까지 모두 탐색해 '성명'·'생년월일'이 포함된 표의 첫 번째 빈 셀(w:tc)에 삽입
        for root_el, _ in get_all_xml_roots(doc):
            for tbl_el in root_el.iter(qn("w:tbl")):
                tbl_txt = "".join(t.text or "" for t in tbl_el.iter(qn("w:t"))).replace(" ", "")
                if ("성명" in tbl_txt or "생년월일" in tbl_txt) and "학력" not in tbl_txt:
                    tc_list = list(tbl_el.iter(qn("w:tc")))
                    if tc_list:
                        first_tc = tc_list[0]
                        first_tc_txt = "".join(t.text or "" for t in first_tc.iter(qn("w:t"))).strip()
                        if not first_tc_txt:
                            p_els = list(first_tc.iter(qn("w:p")))
                            if p_els:
                                p_obj = Paragraph(p_els[0], doc)
                                run = p_obj.add_run()
                                run.add_picture(io.BytesIO(img_bytes), width=Mm(27), height=Mm(35))
                                print(">>> [DOCX 사진 성공] 3순위 기본사항 첫 번째 빈 셀 삽입", flush=True)
                                return

        # 4순위: 도형/텍스트 상자(w:txbxContent) 내부의 '사진' 칸 또는 상단 빈 텍스트 상자에 삽입
        for root_el, _ in get_all_xml_roots(doc):
            for txbx in root_el.iter(qn("w:txbxContent")):
                txbx_txt = "".join(t.text or "" for t in txbx.iter(qn("w:t"))).strip().replace(" ", "").replace("(", "").replace(")", "")
                if txbx_txt in ["사진", "사진3X4", "사진3x4", "3X4", "3x4", "증명사진", ""]:
                    p_els = list(txbx.iter(qn("w:p")))
                    if p_els:
                        p_obj = Paragraph(p_els[0], doc)
                        for r in p_obj.runs:
                            r.text = ""
                        run = p_obj.add_run()
                        run.add_picture(io.BytesIO(img_bytes), width=Mm(27), height=Mm(35))
                        print(">>> [DOCX 사진 성공] 4순위 도형/텍스트 상자 삽입", flush=True)
                        return

        print(">>> [DOCX 사진 경고] 문서 내 증명사진 영역을 찾지 못했습니다.", flush=True)
    except Exception as e:
        print(f">>> [DOCX 사진 삽입 오류] {e}", flush=True)

from openpyxl.drawing.image import Image as XLImage

def _insert_xlsx_photo(sheet, photo_data_url: str):
    if not photo_data_url or not photo_data_url.startswith("data:image"):
        print(f">>> [XLSX 사진 스킵] photo 데이터 없음 (길이: {len(photo_data_url or '')})", flush=True)
        return
    try:
        _, b64_data = photo_data_url.split(",", 1)
        img_bytes = base64.b64decode(b64_data)

        target_coord = None

        # 1순위: 텍스트로 '사진' 관련 문구가 적힌 셀 찾기
        for row in sheet.iter_rows(max_row=25, max_col=15):
            for cell in row:
                raw_val = str(cell.value or "")
                cleaned = "".join(raw_val.split()).replace("(", "").replace(")", "")
                if cleaned in ["사진", "사진3X4", "사진3x4", "3X4", "3x4", "증명사진", "반명함판"]:
                    target_coord = cell.coordinate
                    for m_range in sheet.merged_cells.ranges:
                        if cell.coordinate in m_range:
                            target_coord = sheet.cell(m_range.min_row, m_range.min_col).coordinate
                            break
                    break
            if target_coord:
                break

        # 2순위: '사진' 글자가 도형(Shape)으로 되어 있어 cell.value가 빈 경우, 상단 좌측 세로 병합 셀(A3:A7 등)을 사진 칸으로 인식
        if not target_coord:
            for m_range in sorted(sheet.merged_cells.ranges, key=lambda r: (r.min_row, r.min_col)):
                row_span = m_range.max_row - m_range.min_row + 1
                col_span = m_range.max_col - m_range.min_col + 1
                if m_range.min_row <= 12 and m_range.min_col <= 3 and row_span >= 3 and col_span <= 2:
                    top_left = sheet.cell(m_range.min_row, m_range.min_col)
                    if not str(top_left.value or "").strip():
                        target_coord = top_left.coordinate
                        break

        if not target_coord:
            print(">>> [XLSX 사진 경고] 시트 내에서 증명사진 영역을 찾지 못했습니다.", flush=True)
            return

        sheet[target_coord].value = ""
        xl_img = XLImage(io.BytesIO(img_bytes))
        xl_img.width = 105
        xl_img.height = 135
        sheet.add_image(xl_img, target_coord)
        print(f">>> [XLSX 사진 삽입 성공] 좌표: {target_coord}", flush=True)
    except Exception as e:
        print(f">>> [XLSX 사진 삽입 오류] {e}", flush=True)


def _insert_xlsx_photo(sheet, photo_data_url: str):
    """엑셀 시트에서 '사진' 셀 또는 세로 병합된 증명사진 영역(A3:A7 등)을 찾아 증명사진을 삽입합니다."""
    print(f">>> [XLSX 사진 진입] photo 길이: {len(photo_data_url or '')}", flush=True)
    if not photo_data_url or not photo_data_url.startswith("data:image"):
        return
    try:
        _, b64_data = photo_data_url.split(",", 1)
        img_bytes = base64.b64decode(b64_data)

        target_coord = None
        for row in sheet.iter_rows(max_row=25, max_col=15):
            for cell in row:
                raw_val = str(cell.value or "")
                cleaned = "".join(raw_val.split()).replace("(", "").replace(")", "")
                if cleaned in ["사진", "사진3X4", "사진3x4", "3X4", "3x4", "증명사진", "반명함판"]:
                    target_coord = cell.coordinate
                    for m_range in sheet.merged_cells.ranges:
                        if cell.coordinate in m_range:
                            target_coord = sheet.cell(m_range.min_row, m_range.min_col).coordinate
                            break
                    break
            if target_coord:
                break

        if not target_coord:
            for m_range in sorted(sheet.merged_cells.ranges, key=lambda r: (r.min_row, r.min_col)):
                row_span = m_range.max_row - m_range.min_row + 1
                col_span = m_range.max_col - m_range.min_col + 1
                if m_range.min_row <= 12 and m_range.min_col <= 3 and row_span >= 3 and col_span <= 2:
                    top_left = sheet.cell(m_range.min_row, m_range.min_col)
                    if not str(top_left.value or "").strip():
                        target_coord = top_left.coordinate
                        break

        if not target_coord:
            print(">>> [XLSX 사진 경고] 증명사진 영역 미발견", flush=True)
            return

        sheet[target_coord].value = ""
        xl_img = XLImage(io.BytesIO(img_bytes))
        xl_img.width = 105
        xl_img.height = 135
        sheet.add_image(xl_img, target_coord)
        print(f">>> [XLSX 사진 삽입 성공] 좌표: {target_coord}", flush=True)
    except Exception as e:
        print(f">>> [XLSX 사진 삽입 오류] {e}", flush=True)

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


def fill_native_docx_inplace(file_bytes: bytes, resume_data: dict) -> bytes:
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
    """원본 .xlsx 시트의 셀 병합/너비/서식을 유지하며 증명사진과 빈칸/예시칸을 직접 채웁니다."""
    wb = openpyxl.load_workbook(io.BytesIO(file_bytes))
    sheet = wb.active

    _insert_xlsx_photo(sheet, resume_data.get("profile", {}).get("photo", ""))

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

def build_filled_native_file(filename: str, raw_bytes: bytes, parsed_data: dict) -> tuple[bytes, str, str]:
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

    if ext in [".hwp", ".hwpx"]:
        raise HTTPException(
            status_code=400,
            detail="한컴오피스(.hwp, .hwpx) 양식은 지원하지 않습니다. 워드(.docx) 또는 엑셀(.xlsx) 양식을 첨부해 주세요.",
        )

    return raw_bytes, f"filled_{filename}", "application/octet-stream"

@router.post("/fill-native-template")
async def fill_native_template(
    file: UploadFile = File(...),
    resume_data: str = Form(...)
):
    try:
        parsed_data = json.loads(resume_data)
    except json.JSONDecodeError:
        logger.warning("Invalid resume data in fill-native-template request")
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
        logger.warning("Invalid resume data in fill-native-template request")
        raise HTTPException(status_code=400, detail="유효하지 않은 이력서 데이터입니다.")

    raw_bytes = await file.read()
    filename = file.filename or "resume_template.docx"
    ext = Path(filename).suffix.lower()
    print(f">>> [템플릿 1/3] 양식 수신: {filename} ({len(raw_bytes)} bytes)", flush=True)

    try:
        filled_bytes, out_filename, _ = await asyncio.to_thread(
            build_filled_native_file, filename, raw_bytes, parsed_data
        )
        filled_ext = Path(out_filename).suffix.lower()

        if filled_ext == ".pdf":
            pdf_bytes = filled_bytes
        else:
            pdf_bytes = await asyncio.to_thread(
                convert_file_via_soffice, filled_bytes, filled_ext, "pdf"
            )
            print(">>> [템플릿 3/3] PDF 변환 완료 -> 이미지 렌더링 시작", flush=True)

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
        logger.exception("Template preview failed: %s", e)
        raise HTTPException(status_code=500, detail=f"실제 양식 미리보기 생성 중 오류 발생: {str(e)}")


ONLYOFFICE_DIR = TEMP_DIR / "onlyoffice_files"
ONLYOFFICE_DIR.mkdir(parents=True, exist_ok=True)


def _onlyoffice_jwt(payload: dict) -> str:
    """Create the HS256 token expected by ONLYOFFICE Document Server."""
    secret = os.getenv("ONLYOFFICE_JWT_SECRET", "dev-only-change-this-secret")
    encode = lambda value: base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")
    header = encode(json.dumps({"typ": "JWT", "alg": "HS256"}, separators=(",", ":")).encode())
    body = encode(json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode())
    unsigned = f"{header}.{body}"
    signature = encode(hmac.new(secret.encode(), unsigned.encode(), hashlib.sha256).digest())
    return f"{unsigned}.{signature}"


@router.get("/onlyoffice/files/{filename}")
async def get_onlyoffice_document(filename: str):
    """Serve a prepared document to ONLYOFFICE over the Compose network."""
    if not re.fullmatch(r"[0-9a-f]{32}\.(docx|xlsx|xls|csv)", filename):
        raise HTTPException(status_code=404, detail="문서를 찾을 수 없습니다.")
    path = ONLYOFFICE_DIR / filename
    if not path.is_file():
        raise HTTPException(status_code=404, detail="문서를 찾을 수 없습니다.")
    media_type = (
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        if path.suffix.lower() in {".xlsx", ".xls", ".csv"}
        else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    return Response(path.read_bytes(), media_type=media_type, headers={"Cache-Control": "no-store"})

def _extract_hwp_para_text(payload: bytes) -> tuple[str, bytes]:
    chars = []
    prefix_ctrl = bytearray()
    i = 0
    while i + 1 < len(payload):
        code = struct.unpack("<H", payload[i : i + 2])[0]
        if code in (1, 2, 3, 11, 12, 14, 15, 16, 17, 18, 21, 22, 23):
            prefix_ctrl.extend(payload[i : i + 16])
            i += 16
        elif code in (4, 5, 6, 7, 8, 9, 19, 20):
            prefix_ctrl.extend(payload[i : i + 8])
            i += 8
        elif code in (10, 13):
            i += 2
        elif code >= 32:
            chars.append(chr(code))
            i += 2
        else:
            i += 2
    return "".join(chars).strip(), bytes(prefix_ctrl)

def _hwp_to_exact_layout_docx(hwp_bytes: bytes, resume_data: dict) -> bytes:
    _require_olefile()
    in_ole = olefile.OleFileIO(io.BytesIO(hwp_bytes))
    header = in_ole.openstream("FileHeader").read()
    is_compressed = (header[36] & 1) == 1

    records = []
    for sec in sorted([s for s in in_ole.listdir() if s[0] == "BodyText" and s[1].startswith("Section")]):
        raw = in_ole.openstream(sec).read()
        data = zlib.decompress(raw, -15) if is_compressed else raw
        pos = 0
        while pos + 4 <= len(data):
            rec_header = struct.unpack("<I", data[pos : pos + 4])[0]
            rec_tag = rec_header & 0x3FF
            rec_level = (rec_header >> 10) & 0x3FF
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
            records.append((rec_tag, rec_level, data[payload_start:payload_end]))
            pos = payload_end
    in_ole.close()

    doc = docx.Document()
    for section in doc.sections:
        section.top_margin = Mm(12)
        section.bottom_margin = Mm(12)
        section.left_margin = Mm(14)
        section.right_margin = Mm(14)

    p_title = doc.add_paragraph()
    p_title.alignment = 1
    run_t = p_title.add_run("표 준 이 력 서")
    run_t.bold = True

    idx = 0
    total = len(records)
    while idx < total:
        tag, level, payload = records[idx]
        if tag == 77 and len(payload) >= 8:  # HWPTAG_TABLE
            rows = struct.unpack("<H", payload[4:6])[0]
            cols = struct.unpack("<H", payload[6:8])[0]
            if rows >= 2 and cols >= 2:
                tbl = doc.add_table(rows=rows, cols=cols)
                tbl.style = "Table Grid"
                idx += 1
                while idx < total:
                    c_tag, _, c_pay = records[idx]
                    if c_tag == 77:
                        break
                    if c_tag == 72 and len(c_pay) >= 16:  # HWPTAG_LIST_HEADER (셀 속성)
                        # HWP 5.0 표준 셀 리스트 헤더 오프셋: 8:col, 10:row, 12:col_span, 14:row_span
                        col = struct.unpack("<H", c_pay[8:10])[0]
                        row = struct.unpack("<H", c_pay[10:12])[0]
                        col_span = max(1, struct.unpack("<H", c_pay[12:14])[0])
                        row_span = max(1, struct.unpack("<H", c_pay[14:16])[0])

                        # 만약 오프셋 8:10이 범위를 벗어나면 구버전 오프셋(6:8) 폴백
                        if col >= cols or row >= rows:
                            col = struct.unpack("<H", c_pay[6:8])[0]
                            row = struct.unpack("<H", c_pay[8:10])[0]
                            col_span = max(1, struct.unpack("<H", c_pay[10:12])[0])
                            row_span = max(1, struct.unpack("<H", c_pay[12:14])[0])

                        cell_texts = []
                        idx += 1
                        while idx < total:
                            p_tag, _, p_pay = records[idx]
                            if p_tag in (72, 77):
                                break
                            if p_tag == 67:
                                t_str, _ = _extract_hwp_para_text(p_pay)
                                if t_str:
                                    cell_texts.append(t_str)
                            idx += 1

                        if row < rows and col < cols:
                            end_r = min(rows - 1, row + row_span - 1)
                            end_c = min(cols - 1, col + col_span - 1)
                            target_cell = tbl.cell(row, col)
                            if end_r > row or end_c > col:
                                try:
                                    target_cell = target_cell.merge(tbl.cell(end_r, end_c))
                                except Exception:
                                    pass
                            target_cell.text = "\n".join(cell_texts)
                        continue
                    idx += 1
                doc.add_paragraph("")
                continue
        elif tag == 67 and level == 0:
            t_str, _ = _extract_hwp_para_text(payload)
            if t_str and t_str not in ["표준이력서"]:
                p_sec = doc.add_paragraph()
                r_sec = p_sec.add_run(t_str)
                r_sec.bold = True
        idx += 1

    buf = io.BytesIO()
    doc.save(buf)
    return fill_native_docx_inplace(buf.getvalue(), resume_data)

def fill_native_hwp_inplace(file_bytes: bytes, resume_data: dict) -> bytes:
    _require_olefile()
    """HWPTAG_PARA_LINE_SEG(태그 69)를 제거하여 한글 뷰어가 줄바꿈을 자동 재계산하도록 한 정상 .hwp를 생성합니다."""
    in_ole = olefile.OleFileIO(io.BytesIO(file_bytes))
    header = in_ole.openstream("FileHeader").read()
    is_compressed = (header[36] & 1) == 1

    section_records = {}
    slots = {}
    slot_meta = {}
    slot_idx = 0

    for sec in sorted([s for s in in_ole.listdir() if s[0] == "BodyText" and s[1].startswith("Section")]):
        sec_key = "/".join(sec)
        raw = in_ole.openstream(sec).read()
        data = zlib.decompress(raw, -15) if is_compressed else raw
        records = []
        pos = 0
        last_para_hdr_idx = -1
        while pos + 4 <= len(data):
            rec_header = struct.unpack("<I", data[pos : pos + 4])[0]
            rec_tag = rec_header & 0x3FF
            rec_level = (rec_header >> 10) & 0x3FF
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

            payload = bytearray(data[payload_start:payload_end])
            rec_idx = len(records)
            records.append([rec_tag, rec_level, payload])

            if rec_tag == 66:  # HWPTAG_PARA_HEADER
                last_para_hdr_idx = rec_idx
            elif rec_tag == 67:  # HWPTAG_PARA_TEXT
                txt, prefix_ctrl = _extract_hwp_para_text(payload)
                if txt not in ["사진"]:
                    sid = f"b_{slot_idx}"
                    slots[sid] = txt if txt else "(빈칸)"
                    slot_meta[sid] = (sec_key, rec_idx, last_para_hdr_idx, prefix_ctrl)
                    slot_idx += 1

            pos = payload_end
        section_records[sec_key] = records
    in_ole.close()

    mapped = ai_map_inplace_slots(slots, resume_data)
    modified_para_hdrs = set()

    for sid, new_val in mapped.items():
        if sid not in slot_meta:
            continue
        sec, rec_idx, hdr_idx, prefix_ctrl = slot_meta[sid]
        new_payload = bytearray(prefix_ctrl + str(new_val).encode("utf-16le") + struct.pack("<H", 13))
        section_records[sec][rec_idx][2] = new_payload
        modified_para_hdrs.add((sec, hdr_idx))

        if hdr_idx >= 0 and len(section_records[sec][hdr_idx][2]) >= 4:
            old_nchars = struct.unpack("<I", section_records[sec][hdr_idx][2][:4])[0]
            high_bit = old_nchars & 0x80000000
            struct.pack_into("<I", section_records[sec][hdr_idx][2], 0, high_bit | (len(new_payload) // 2))

        if rec_idx + 1 < len(section_records[sec]) and section_records[sec][rec_idx + 1][0] == 68:
            cs_pay = section_records[sec][rec_idx + 1][2]
            if len(cs_pay) >= 8:
                section_records[sec][rec_idx + 1][2] = bytearray(b"\x00\x00\x00\x00" + cs_pay[4:8])

    updated_streams = {}
    for sec, records in section_records.items():
        out_sec = bytearray()
        cur_hdr_idx = -1
        for idx_r, (rec_tag, rec_level, payload) in enumerate(records):
            if rec_tag == 66:
                cur_hdr_idx = idx_r
            # 수정된 문단의 기존 줄 나눔 캐시(태그 69)는 제거해야 뷰어가 새 글자를 백지로 날리지 않고 재렌더링함
            if rec_tag == 69 and (sec, cur_hdr_idx) in modified_para_hdrs:
                continue

            plen = len(payload)
            if plen < 0xFFF:
                hdr = (plen << 20) | (rec_level << 10) | rec_tag
                out_sec.extend(struct.pack("<I", hdr))
            else:
                hdr = (0xFFF << 20) | (rec_level << 10) | rec_tag
                out_sec.extend(struct.pack("<II", hdr, plen))
            out_sec.extend(payload)

        if is_compressed:
            compressor = zlib.compressobj(zlib.Z_DEFAULT_COMPRESSION, zlib.DEFLATED, -15)
            updated_streams[sec] = compressor.compress(bytes(out_sec)) + compressor.flush()
        else:
            updated_streams[sec] = bytes(out_sec)

    return _rebuild_ole2_with_updated_streams(file_bytes, updated_streams)
def _rebuild_ole2_with_updated_streams(orig_bytes: bytes, updated_streams: dict[str, bytes]) -> bytes:
    _require_olefile()
    """원본 OLE2(.hwp)의 스트림 크기가 커져도 FileHeader(256B)와 섹터(FAT)를 정확히 유지해 정상 .hwp로 조립합니다."""
    ole = olefile.OleFileIO(io.BytesIO(orig_bytes))
    sector_size = ole.sector_size
    mini_cutoff = ole.ministream_cutoff_size

    all_entries = []
    for entry in ole.direntries:
        if entry is None:
            all_entries.append(None)
            continue
        matched_path = None
        for p in ole.listdir(streams=True, storages=True):
            if ole._find(p) == entry.sid:
                matched_path = "/".join(p)
                break

        data = b""
        if entry.entry_type == 2 and matched_path:
            if matched_path in updated_streams:
                data = updated_streams[matched_path]
            else:
                data = ole.openstream(matched_path).read()
        all_entries.append({
            "sid": entry.sid,
            "name": entry.name,
            "type": entry.entry_type,
            "color": entry.color,
            "left": entry.sid_left,
            "right": entry.sid_right,
            "child": entry.sid_child,
            "clsid": entry.clsid,
            "state": entry.dwUserFlags,
            "ctime": entry.createTime,
            "mtime": entry.modifyTime,
            "data": data,
        })
    ole.close()

    sectors = []
    fat = []

    def alloc_sectors(blob: bytes) -> int:
        if not blob:
            return -2
        start_sec = len(sectors)
        num_secs = (len(blob) + sector_size - 1) // sector_size
        padded = blob.ljust(num_secs * sector_size, b"\x00")
        for i in range(num_secs):
            sec_idx = len(sectors)
            sectors.append(padded[i * sector_size : (i + 1) * sector_size])
            fat.append(sec_idx + 1 if i < num_secs - 1 else -2)
        return start_sec

    for item in all_entries:
        if item is None:
            continue
        if item["type"] == 2:
            raw_d = item["data"]
            true_size = len(raw_d)
            padded_for_normal_fat = raw_d.ljust(mini_cutoff, b"\x00") if 0 < true_size < mini_cutoff else raw_d
            item["start_sec"] = alloc_sectors(padded_for_normal_fat)
            item["size"] = true_size
        else:
            item["start_sec"] = -2
            item["size"] = 0

    dir_bytes = bytearray()
    for item in all_entries:
        if item is None:
            dir_bytes.extend(b"\x00" * 128)
            continue
        name_utf16 = (item["name"] + "\x00").encode("utf-16le")[:64]
        name_len = len(name_utf16)
        dir_bytes.extend(name_utf16.ljust(64, b"\x00"))
        dir_bytes.extend(struct.pack("<H", name_len))
        dir_bytes.extend(struct.pack("<BB", item["type"], item["color"]))
        dir_bytes.extend(struct.pack("<iii", item["left"], item["right"], item["child"]))
        dir_bytes.extend(item["clsid"].ljust(16, b"\x00")[:16])
        dir_bytes.extend(struct.pack("<IQQ", item["state"], item["ctime"], item["mtime"]))
        dir_bytes.extend(struct.pack("<iQ", item["start_sec"], item["size"]))

    dir_start_sec = alloc_sectors(bytes(dir_bytes))

    entries_per_fat_sec = sector_size // 4
    num_fat_secs = (len(fat) + entries_per_fat_sec + 15) // entries_per_fat_sec
    fat_start_sec = len(sectors)
    for _ in range(num_fat_secs):
        fat.append(-3)
        sectors.append(b"\x00" * sector_size)
    while len(fat) < num_fat_secs * entries_per_fat_sec:
        fat.append(-1)
    for i in range(num_fat_secs):
        chunk = fat[i * entries_per_fat_sec : (i + 1) * entries_per_fat_sec]
        sectors[fat_start_sec + i] = struct.pack(f"<{entries_per_fat_sec}i", *chunk)

    header = bytearray(512)
    header[0:8] = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
    sector_shift = 9 if sector_size == 512 else 12
    struct.pack_into("<HH", header, 24, 0x003E, 0x0003)
    struct.pack_into("<H", header, 28, 0xFFFE)
    struct.pack_into("<HH", header, 30, sector_shift, 6)
    struct.pack_into("<I", header, 44, num_fat_secs)
    struct.pack_into("<I", header, 48, dir_start_sec)
    struct.pack_into("<I", header, 56, mini_cutoff)
    struct.pack_into("<iI", header, 60, -2, 0)
    struct.pack_into("<iI", header, 68, -2, 0)

    difat = [-1] * 109
    for i in range(min(num_fat_secs, 109)):
        difat[i] = fat_start_sec + i
    struct.pack_into("<109i", header, 76, *difat)

    return bytes(header) + b"".join(sectors)

@router.post("/onlyoffice/prepare")
async def prepare_onlyoffice_session(
    file: UploadFile = File(...),
    resume_data: str = Form(...)
):
    """기업 양식에 기존 이력서를 초안으로 채운 뒤 ONLYOFFICE 에디터 실행용 설정(config)을 반환합니다."""
    try:
        parsed_data = json.loads(resume_data)
    except json.JSONDecodeError:
        logger.warning("Invalid resume data in fill-native-template request")
        raise HTTPException(status_code=400, detail="유효하지 않은 이력서 데이터입니다.")

    raw_bytes = await file.read()
    filename = file.filename or "resume_template.docx"
    ext = Path(filename).suffix.lower()

    if ext == ".hwp":
        filled_bytes = await asyncio.to_thread(_hwp_to_exact_layout_docx, raw_bytes, parsed_data)
        target_name = f"{Path(filename).stem}.docx"
    else:
        filled_bytes, out_name, _ = await asyncio.to_thread(
            build_filled_native_file, filename, raw_bytes, parsed_data
        )
        target_name = out_name

    doc_key = uuid.uuid4().hex
    target_ext = Path(target_name).suffix.lower().lstrip(".")
    saved_filename = f"{doc_key}.{target_ext}"
    local_path = ONLYOFFICE_DIR / saved_filename
    local_path.write_bytes(filled_bytes)

    doc_type = "cell" if target_ext in ["xlsx", "xls", "csv"] else "word"
    backend_url = os.getenv("ONLYOFFICE_BACKEND_URL", "http://host.docker.internal:8000").rstrip("/")

    config = {
        "documentType": doc_type,
        "document": {
            "fileType": target_ext,
            "key": doc_key,
            "title": target_name,
            "url": f"{backend_url}/api/resume/onlyoffice/files/{saved_filename}",
        },
        "editorConfig": {
            "mode": "edit",
            "lang": "ko",
            "user": {"id": "applicant-1", "name": parsed_data.get("profile", {}).get("name") or "지원자"},
            "customization": {
                "compactHeader": True,
                "toolbarNoTabs": False,
            },
        },
    }
    config["token"] = _onlyoffice_jwt(config)
    return {"config": config, "docKey": doc_key, "fileName": target_name}

@router.post("/onlyoffice/proxy-download")
async def proxy_download_onlyoffice(
    url: str = Form(...),
    target_ext: str = Form(default=".docx"),
    orig_hwp: UploadFile | None = File(default=None),
    resume_data: str = Form(default="{}"),
):
    """ONLYOFFICE에서 편집 완료된 문서를 받아, 원본이 .hwp면 원본 레이아웃을 유지한 실제 .hwp로 반환합니다."""
    parsed_url = urlsplit(url)
    if url.startswith("/") and not url.startswith("//"):
        download_path = url
    elif parsed_url.scheme in {"http", "https"} and parsed_url.hostname in {
        "localhost", "127.0.0.1", "onlyoffice", "goodvibe-onlyoffice"
    }:
        download_path = parsed_url.path
        if parsed_url.query:
            download_path += f"?{parsed_url.query}"
    else:
        raise HTTPException(status_code=400, detail="ONLYOFFICE 다운로드 주소가 올바르지 않습니다.")
    internal_url = os.getenv("ONLYOFFICE_INTERNAL_URL", "http://onlyoffice").rstrip("/")
    file_url = f"{internal_url}{download_path}"

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.get(file_url)
        if resp.status_code != 200 or len(resp.content) < 500:
            raise HTTPException(status_code=502, detail=f"ONLYOFFICE 파일 수신 실패 (status={resp.status_code})")

    edited_bytes = resp.content

    if target_ext.lower() == ".hwp" and orig_hwp is not None:
        orig_hwp_bytes = await orig_hwp.read()
        try:
            parsed_resume = json.loads(resume_data)
        except Exception:
            parsed_resume = {}

        edited_doc = docx.Document(io.BytesIO(edited_bytes))
        edited_lines = [p.text.strip() for p in edited_doc.paragraphs if p.text.strip()]
        for tbl in edited_doc.tables:
            for row in tbl.rows:
                row_vals = [c.text.strip() for c in row.cells if c.text.strip()]
                if row_vals:
                    edited_lines.append(" | ".join(row_vals))
        parsed_resume["edited_document_snapshot"] = "\n".join(edited_lines)

        hwp_out = await asyncio.to_thread(fill_native_hwp_inplace, orig_hwp_bytes, parsed_resume)
        return Response(content=hwp_out, media_type="application/x-hwp")

    return Response(content=edited_bytes, media_type="application/octet-stream")

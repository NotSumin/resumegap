"""Resume export helpers. Optional libraries are imported only when an export is requested."""

from io import BytesIO
from xml.sax.saxutils import escape


def _resume_lines(resume: dict) -> list[tuple[str, str]]:
    lines = [(resume.get("headline") or resume.get("summary") or "이력서", "title")]
    contact = resume.get("contact") or {}
    contact_values = [
        resume.get("name", ""),
        contact.get("email", ""),
        contact.get("phone", ""),
        contact.get("location", ""),
    ]
    lines.extend((value, "normal") for value in contact_values if value)
    if resume.get("summary"):
        lines.extend([("요약", "heading"), (resume["summary"], "normal")])
    if resume.get("skills"):
        lines.extend([("기술", "heading"), (" · ".join(resume["skills"]), "normal")])

    section_titles = {
        "education": "학력",
        "experience": "경력",
        "projects": "프로젝트",
        "certifications": "자격",
        "training": "교육",
        "activities": "활동",
    }
    for section_name, title in section_titles.items():
        entries = (resume.get("sections") or {}).get(section_name, [])
        if not entries:
            continue
        lines.append((title, "heading"))
        for entry in entries:
            label = (
                entry.get("name")
                or entry.get("company")
                or entry.get("school")
                or ""
            )
            role = entry.get("role") or entry.get("degree") or ""
            if label:
                lines.append((" · ".join(value for value in (label, role) if value), "subheading"))
            for key in (
                "description",
                "team_result",
                "personal_contribution",
            ):
                if entry.get(key):
                    lines.append((entry[key], "normal"))
            for key in ("achievements", "personal_contributions", "skills"):
                values = entry.get(key) or []
                if values:
                    lines.append((" · ".join(values), "normal"))

    if resume.get("portfolio_urls"):
        lines.extend([("포트폴리오", "heading")])
        lines.extend((str(url), "normal") for url in resume["portfolio_urls"])
    if resume.get("content"):
        lines.extend([("원본 이력서", "heading"), (resume["content"], "normal")])
    return lines


def export_docx(resume: dict) -> bytes:
    from docx import Document

    document = Document()
    for text, style in _resume_lines(resume):
        if style == "title":
            document.add_heading(text, level=0)
        elif style == "heading":
            document.add_heading(text, level=1)
        elif style == "subheading":
            document.add_heading(text, level=2)
        else:
            document.add_paragraph(text)
    output = BytesIO()
    document.save(output)
    return output.getvalue()


def export_pdf(resume: dict) -> bytes:
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_LEFT
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.cidfonts import UnicodeCIDFont
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

    font_name = "HYSMyeongJo-Medium"
    pdfmetrics.registerFont(UnicodeCIDFont(font_name))
    styles = getSampleStyleSheet()
    styles.add(
        ParagraphStyle(
            name="ResumeTitle",
            parent=styles["Title"],
            fontName=font_name,
            fontSize=22,
            leading=28,
            alignment=TA_LEFT,
            textColor=colors.HexColor("#102b4e"),
            spaceAfter=10,
        )
    )
    styles.add(
        ParagraphStyle(
            name="ResumeHeading",
            parent=styles["Heading2"],
            fontName=font_name,
            fontSize=14,
            leading=20,
            textColor=colors.HexColor("#102b4e"),
            spaceBefore=10,
            spaceAfter=4,
        )
    )
    styles.add(
        ParagraphStyle(
            name="ResumeSubheading",
            parent=styles["BodyText"],
            fontName=font_name,
            fontSize=11,
            leading=16,
            spaceBefore=4,
            spaceAfter=2,
        )
    )
    styles.add(
        ParagraphStyle(
            name="ResumeBody",
            parent=styles["BodyText"],
            fontName=font_name,
            fontSize=10,
            leading=15,
            wordWrap="CJK",
            spaceAfter=3,
        )
    )

    output = BytesIO()
    doc = SimpleDocTemplate(
        output,
        pagesize=A4,
        rightMargin=42,
        leftMargin=42,
        topMargin=42,
        bottomMargin=42,
        title=resume.get("name", "ResumeGap Resume"),
    )
    story = []
    for text, kind in _resume_lines(resume):
        style_name = {
            "title": "ResumeTitle",
            "heading": "ResumeHeading",
            "subheading": "ResumeSubheading",
            "normal": "ResumeBody",
        }[kind]
        safe_text = escape(str(text)).replace("\n", "<br/>")
        story.append(Paragraph(safe_text, styles[style_name]))
        if kind == "heading":
            story.append(Spacer(1, 2))
    doc.build(story)
    return output.getvalue()

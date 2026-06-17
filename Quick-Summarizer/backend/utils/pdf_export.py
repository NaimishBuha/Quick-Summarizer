import re
from io import BytesIO
from datetime import datetime

from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)
from reportlab.lib.enums import TA_CENTER

ACCENT = colors.HexColor("#6c63ff")
MUTED = colors.HexColor("#6b7280")
DARK = colors.HexColor("#1a1e2a")


def _escape(text: str) -> str:
    """Escape XML-sensitive characters before handing text to ReportLab's
    Paragraph, which interprets a small XML-like markup subset (<b>, <i>,
    <sub>, <super>, etc). Raw user/AI-generated text must not be allowed to
    inject markup or break the parser."""
    if not text:
        return ""
    return (
        text.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def _summary_to_paragraphs(summary_text: str, body_style) -> list:
    """Split the AI-generated summary into paragraphs, preserving simple
    bullet lines (starting with • or -) as their own flowables."""
    flowables = []
    blocks = [b.strip() for b in re.split(r"\n{2,}|\r\n{2,}", summary_text) if b.strip()]
    if len(blocks) <= 1:
        # AI often returns one giant paragraph with inline bullets — split
        # on bullet markers so they don't all run together as one block.
        blocks = [b.strip() for b in re.split(r"(?=•)", summary_text) if b.strip()]

    for block in blocks:
        safe = _escape(block)
        flowables.append(Paragraph(safe, body_style))
        flowables.append(Spacer(1, 6))
    return flowables


def generate_summary_pdf(summary_doc: dict) -> BytesIO:
    """Render a saved summary document into a styled PDF and return it as
    an in-memory buffer ready to be sent as a file response."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        topMargin=0.75 * inch,
        bottomMargin=0.75 * inch,
        leftMargin=0.75 * inch,
        rightMargin=0.75 * inch,
        title=summary_doc.get("title", "Summary"),
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "QSTitle", parent=styles["Heading1"], fontSize=20,
        textColor=DARK, spaceAfter=4, leading=24,
    )
    meta_style = ParagraphStyle(
        "QSMeta", parent=styles["Normal"], fontSize=9,
        textColor=MUTED, spaceAfter=14,
    )
    section_style = ParagraphStyle(
        "QSSection", parent=styles["Heading2"], fontSize=13,
        textColor=ACCENT, spaceBefore=16, spaceAfter=8,
    )
    body_style = ParagraphStyle(
        "QSBody", parent=styles["Normal"], fontSize=10.5,
        leading=16, textColor=DARK,
    )
    footer_style = ParagraphStyle(
        "QSFooter", parent=styles["Normal"], fontSize=8,
        textColor=MUTED, alignment=TA_CENTER,
    )

    story = []

    # ── Header ──────────────────────────────────────────────────────────
    story.append(Paragraph(_escape(summary_doc.get("title", "Summary")), title_style))

    created_at = summary_doc.get("created_at")
    if isinstance(created_at, datetime):
        date_str = created_at.strftime("%B %d, %Y at %I:%M %p")
    else:
        date_str = str(created_at) if created_at else ""

    source_type = (summary_doc.get("source_type") or "").upper()
    mode = (summary_doc.get("mode") or "general").replace("_", " ").title()
    meta_line = f"{source_type} &nbsp;&middot;&nbsp; {mode} Mode &nbsp;&middot;&nbsp; Generated {date_str}"
    story.append(Paragraph(meta_line, meta_style))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#e5e7eb")))
    story.append(Spacer(1, 12))

    # ── Stats ───────────────────────────────────────────────────────────
    stats = summary_doc.get("stats") or {}
    if stats:
        stat_data = [[
            f"{stats.get('word_count', '-')} words",
            f"{stats.get('reading_time_minutes', '-')} min read",
            f"{stats.get('compression_percent', '-')}% compressed",
        ]]
        stat_table = Table(stat_data, colWidths=[2.0 * inch] * 3)
        stat_table.setStyle(TableStyle([
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("TEXTCOLOR", (0, 0), (-1, -1), MUTED),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f5f6fa")),
        ]))
        story.append(stat_table)
        story.append(Spacer(1, 10))

    # ── Summary ─────────────────────────────────────────────────────────
    story.append(Paragraph("Summary", section_style))
    summary_text = summary_doc.get("summary", "")
    story.extend(_summary_to_paragraphs(summary_text, body_style))

    # ── Key Insights ────────────────────────────────────────────────────
    insights = summary_doc.get("insights") or []
    if insights:
        story.append(Paragraph("Key Insights", section_style))
        for i, insight in enumerate(insights, 1):
            story.append(Paragraph(f"{i}. {_escape(insight)}", body_style))
            story.append(Spacer(1, 4))

    # ── Keywords ────────────────────────────────────────────────────────
    keywords = summary_doc.get("keywords") or []
    if keywords:
        story.append(Paragraph("Keywords", section_style))
        story.append(Paragraph(_escape(" &nbsp;&bull;&nbsp; ".join(keywords)), body_style))

    # ── Source ──────────────────────────────────────────────────────────
    source_ref = summary_doc.get("source_ref")
    if source_ref:
        story.append(Spacer(1, 16))
        story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#e5e7eb")))
        story.append(Spacer(1, 8))
        story.append(Paragraph(f"Source: {_escape(source_ref)}", footer_style))

    story.append(Spacer(1, 4))
    story.append(Paragraph("Generated by Quick Summarizer", footer_style))

    doc.build(story)
    buffer.seek(0)
    return buffer

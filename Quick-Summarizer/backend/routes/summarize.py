from flask import Blueprint, request, jsonify, current_app, send_file
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request
from pypdf import PdfReader
from io import BytesIO
from deep_translator import GoogleTranslator
import requests
import re
from utils.ai_processor import get_youtube_transcript, extract_url_content, generate_summary
from utils.pdf_export import generate_summary_pdf
from models.schemas import summary_schema
from middleware.rate_limit import limiter

summarize_bp = Blueprint("summarize", __name__)

def get_optional_user_id():
    try:
        verify_jwt_in_request(optional=True)
        return get_jwt_identity()
    except Exception:
        return None

def save_summary(db, user_id, source_type, source_ref, result, length, mode, language):
    doc = summary_schema(user_id, source_type, source_ref, result, length, mode, language)
    inserted = db.summaries.insert_one(doc)
    if user_id:
        from bson import ObjectId
        db.users.update_one(
            {"_id": ObjectId(user_id)},
            {"$inc": {"stats.total_summaries": 1, f"stats.{source_type}_count": 1}}
        )
    return {
        "summary_id": str(inserted.inserted_id),
        "title": doc["title"],
        "source_type": source_type,
        "source_ref": source_ref,
        "mode": mode,
    }

@summarize_bp.route("/youtube", methods=["POST"])
@limiter.limit("20 per hour")
def summarize_youtube():
    user_id = get_optional_user_id()
    data = request.get_json(silent=True) or {}
    url = data.get("url", "").strip()
    length = data.get("length", "medium")
    mode = data.get("mode", "general")
    language = data.get("language", "en")

    if not url:
        return jsonify({"error": "YouTube URL required"}), 400

    try:
        transcript = get_youtube_transcript(url)
        result = generate_summary(transcript, length, mode)
        if language != "en":
            result["summary"] = translate_text(result["summary"], language)
        summary_meta = save_summary(current_app.db, user_id, "youtube", url, result, length, mode, language)
        return jsonify({"success": True, **summary_meta, **result})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        return jsonify({"error": f"Processing failed: {str(e)}"}), 500

@summarize_bp.route("/pdf", methods=["POST"])
@limiter.limit("20 per hour")
def summarize_pdf():
    user_id = get_optional_user_id()
    length = request.form.get("length", "medium")
    mode = request.form.get("mode", "general")
    language = request.form.get("language", "en")

    if "pdf" not in request.files:
        return jsonify({"error": "No PDF uploaded"}), 400

    file = request.files["pdf"]
    if not file.filename.lower().endswith(".pdf"):
        return jsonify({"error": "File must be a PDF"}), 400

    try:
        pdf_reader = PdfReader(BytesIO(file.read()))
        if pdf_reader.is_encrypted:
            try:
                pdf_reader.decrypt("")  # try empty password first
            except Exception:
                return jsonify({"error": "This PDF is password-protected and cannot be read."}), 400

        text = " ".join(page.extract_text() or "" for page in pdf_reader.pages)
        text = " ".join(text.split())
        if not text.strip():
            return jsonify({"error": "Could not extract text from PDF. It may be a scanned image with no selectable text."}), 400

        result = generate_summary(text, length, mode)
        if language != "en":
            result["summary"] = translate_text(result["summary"], language)
        summary_meta = save_summary(current_app.db, user_id, "pdf", file.filename, result, length, mode, language)
        return jsonify({"success": True, **summary_meta, **result})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        return jsonify({"error": f"Processing failed: {str(e)}"}), 500

@summarize_bp.route("/url", methods=["POST"])
@limiter.limit("20 per hour")
def summarize_url():
    user_id = get_optional_user_id()
    data = request.get_json(silent=True) or {}
    url = data.get("url", "").strip()
    length = data.get("length", "medium")
    mode = data.get("mode", "general")
    language = data.get("language", "en")

    if not url or not url.startswith(("http://", "https://")):
        return jsonify({"error": "Valid URL required"}), 400

    try:
        text = extract_url_content(url)
        if not text.strip():
            return jsonify({"error": "Could not extract content from URL"}), 400

        result = generate_summary(text, length, mode)
        if language != "en":
            result["summary"] = translate_text(result["summary"], language)
        summary_meta = save_summary(current_app.db, user_id, "url", url, result, length, mode, language)
        return jsonify({"success": True, **summary_meta, **result})
    except requests.exceptions.Timeout:
        return jsonify({"error": "The website took too long to respond. Try again later."}), 504
    except requests.exceptions.RequestException as e:
        return jsonify({"error": f"Could not reach that URL: {str(e)}"}), 400
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        return jsonify({"error": f"Processing failed: {str(e)}"}), 500

@summarize_bp.route("/translate", methods=["POST"])
@limiter.limit("40 per hour")
def translate():
    data = request.get_json(silent=True) or {}
    text = data.get("text", "")
    lang = data.get("lang", "en")
    if not text:
        return jsonify({"error": "No text provided"}), 400
    try:
        translated = translate_text(text, lang)
        return jsonify({"translated_text": translated})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

def translate_text(text, lang):
    """Translate text via deep-translator, chunking long text since most
    translation backends cap input length per call (~5000 chars). Falls
    back to the original text for any chunk that fails rather than
    crashing the whole request."""
    if not text:
        return text

    try:
        translator = GoogleTranslator(source="auto", target=lang)
    except Exception:
        # Unsupported language code or translator init failure
        return text

    max_chunk = 4500
    if len(text) <= max_chunk:
        try:
            return translator.translate(text)
        except Exception:
            return text

    # Split into sentence-ish chunks so we don't cut words mid-translation
    pieces = []
    remaining = text
    while remaining:
        piece = remaining[:max_chunk]
        if len(remaining) > max_chunk:
            split_at = piece.rfind(". ")
            if split_at > max_chunk // 2:
                piece = piece[: split_at + 1]
        pieces.append(piece)
        remaining = remaining[len(piece):]

    translated_pieces = []
    for piece in pieces:
        try:
            translated_pieces.append(translator.translate(piece))
        except Exception:
            translated_pieces.append(piece)  # fall back to original for this piece

    return " ".join(translated_pieces)


@summarize_bp.route("/export-pdf", methods=["POST"])
@limiter.limit("20 per hour")
def export_pdf():
    """Export a summary to PDF without requiring it to be saved first —
    used by the Home page so guest users (and logged-in users who haven't
    saved yet) can still download a PDF of whatever they just generated."""
    data = request.get_json(silent=True) or {}
    summary_text = (data.get("summary") or "").strip()
    if not summary_text:
        return jsonify({"error": "No summary content to export"}), 400

    # Build a minimal doc-shaped dict matching what generate_summary_pdf expects
    doc = {
        "title": data.get("title") or "Quick Summarizer Export",
        "summary": summary_text,
        "keywords": data.get("keywords") or [],
        "insights": data.get("insights") or [],
        "stats": data.get("stats") or {},
        "source_type": data.get("source_type") or "",
        "source_ref": data.get("source_ref") or "",
        "mode": data.get("mode") or "general",
        "created_at": None,
    }

    try:
        pdf_buffer = generate_summary_pdf(doc)
    except Exception:
        return jsonify({"error": "Failed to generate PDF"}), 500

    safe_title = re.sub(r"[^A-Za-z0-9_-]+", "_", doc["title"])[:50] or "summary"
    return send_file(
        pdf_buffer,
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"{safe_title}.pdf",
    )

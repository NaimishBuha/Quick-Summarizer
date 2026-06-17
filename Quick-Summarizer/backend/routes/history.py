from flask import Blueprint, request, jsonify, current_app, send_file
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId
import re
from utils.pdf_export import generate_summary_pdf

history_bp = Blueprint("history", __name__)

MAX_PAGE_LIMIT = 50

@history_bp.route("/", methods=["GET"])
@jwt_required()
def get_history():
    user_id = get_jwt_identity()
    page = max(1, int(request.args.get("page", 1)))
    limit = min(MAX_PAGE_LIMIT, max(1, int(request.args.get("limit", 10))))
    search = request.args.get("search", "")
    source_type = request.args.get("type", "")

    query = {"user_id": ObjectId(user_id)}
    if search:
        # Escape regex metacharacters in user input — without this, a
        # crafted pattern could trigger catastrophic backtracking (ReDoS)
        # or match unintended documents.
        safe_search = re.escape(search)
        query["$or"] = [
            {"title": {"$regex": safe_search, "$options": "i"}},
            {"keywords": {"$regex": safe_search, "$options": "i"}},
        ]
    if source_type:
        query["source_type"] = source_type

    db = current_app.db
    total = db.summaries.count_documents(query)
    summaries = list(
        db.summaries.find(query, {"summary": 0})
        .sort("created_at", -1)
        .skip((page - 1) * limit)
        .limit(limit)
    )
    for s in summaries:
        s["_id"] = str(s["_id"])
        s["user_id"] = str(s["user_id"])
        if "created_at" in s:
            s["created_at"] = s["created_at"].isoformat()

    return jsonify({"summaries": summaries, "total": total, "page": page, "pages": -(-total // limit)})

@history_bp.route("/<summary_id>", methods=["GET"])
@jwt_required()
def get_summary(summary_id):
    user_id = get_jwt_identity()
    db = current_app.db
    try:
        summary = db.summaries.find_one({"_id": ObjectId(summary_id), "user_id": ObjectId(user_id)})
    except Exception:
        return jsonify({"error": "Invalid summary id"}), 400
    if not summary:
        return jsonify({"error": "Not found"}), 404
    summary["_id"] = str(summary["_id"])
    summary["user_id"] = str(summary["user_id"])
    if "created_at" in summary:
        summary["created_at"] = summary["created_at"].isoformat()
    return jsonify(summary)

@history_bp.route("/<summary_id>", methods=["DELETE"])
@jwt_required()
def delete_summary(summary_id):
    user_id = get_jwt_identity()
    db = current_app.db
    try:
        oid = ObjectId(summary_id)
    except Exception:
        return jsonify({"error": "Invalid summary id"}), 400
    result = db.summaries.delete_one({"_id": oid, "user_id": ObjectId(user_id)})
    if result.deleted_count == 0:
        return jsonify({"error": "Not found"}), 404
    return jsonify({"success": True})

@history_bp.route("/<summary_id>/export", methods=["GET"])
@jwt_required()
def export_summary_pdf(summary_id):
    user_id = get_jwt_identity()
    db = current_app.db
    try:
        oid = ObjectId(summary_id)
    except Exception:
        return jsonify({"error": "Invalid summary id"}), 400

    summary = db.summaries.find_one({"_id": oid, "user_id": ObjectId(user_id)})
    if not summary:
        return jsonify({"error": "Not found"}), 404

    try:
        pdf_buffer = generate_summary_pdf(summary)
    except Exception:
        return jsonify({"error": "Failed to generate PDF"}), 500

    safe_title = re.sub(r"[^A-Za-z0-9_-]+", "_", summary.get("title", "summary"))[:50] or "summary"
    return send_file(
        pdf_buffer,
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"{safe_title}.pdf",
    )

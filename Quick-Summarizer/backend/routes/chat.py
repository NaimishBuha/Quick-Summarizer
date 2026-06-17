from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId
from datetime import datetime, timezone

from utils.ai_processor import _get_model, _generate_safe
from utils.chat import build_chat_prompt, trim_conversation
from middleware.rate_limit import limiter

chat_bp = Blueprint("chat", __name__)

MAX_QUESTION_LENGTH = 1000


@chat_bp.route("/<summary_id>/messages", methods=["GET"])
@jwt_required()
def get_chat_history(summary_id):
    user_id = get_jwt_identity()
    db = current_app.db
    try:
        oid = ObjectId(summary_id)
    except Exception:
        return jsonify({"error": "Invalid summary id"}), 400

    summary = db.summaries.find_one(
        {"_id": oid, "user_id": ObjectId(user_id)}, {"chat_history": 1}
    )
    if not summary:
        return jsonify({"error": "Not found"}), 404

    history = summary.get("chat_history", [])
    for msg in history:
        if isinstance(msg.get("created_at"), datetime):
            msg["created_at"] = msg["created_at"].isoformat()

    return jsonify({"messages": history})


@chat_bp.route("/<summary_id>/messages", methods=["POST"])
@jwt_required()
@limiter.limit("30 per hour")
def send_chat_message(summary_id):
    user_id = get_jwt_identity()
    db = current_app.db
    try:
        oid = ObjectId(summary_id)
    except Exception:
        return jsonify({"error": "Invalid summary id"}), 400

    data = request.get_json(silent=True) or {}
    question = (data.get("message") or "").strip()
    if not question:
        return jsonify({"error": "Message cannot be empty"}), 400
    if len(question) > MAX_QUESTION_LENGTH:
        return jsonify({"error": f"Message is too long (max {MAX_QUESTION_LENGTH} characters)"}), 400

    summary = db.summaries.find_one({"_id": oid, "user_id": ObjectId(user_id)})
    if not summary:
        return jsonify({"error": "Not found"}), 404

    conversation = summary.get("chat_history", [])

    try:
        model = _get_model()
    except RuntimeError as e:
        return jsonify({"error": str(e)}), 503

    prompt = build_chat_prompt(summary, conversation, question)
    answer = _generate_safe(model, prompt)
    if not answer:
        return jsonify({
            "error": "The AI couldn't generate a response. It may have been "
                      "blocked by content safety filters — try rephrasing."
        }), 502

    now = datetime.now(timezone.utc)
    user_msg = {"role": "user", "content": question, "created_at": now}
    assistant_msg = {"role": "assistant", "content": answer, "created_at": now}

    updated_conversation = trim_conversation(conversation + [user_msg, assistant_msg])

    db.summaries.update_one(
        {"_id": oid, "user_id": ObjectId(user_id)},
        {"$set": {"chat_history": updated_conversation}},
    )

    return jsonify({
        "message": {"role": "assistant", "content": answer, "created_at": now.isoformat()}
    })


@chat_bp.route("/<summary_id>/messages", methods=["DELETE"])
@jwt_required()
def clear_chat_history(summary_id):
    user_id = get_jwt_identity()
    db = current_app.db
    try:
        oid = ObjectId(summary_id)
    except Exception:
        return jsonify({"error": "Invalid summary id"}), 400

    result = db.summaries.update_one(
        {"_id": oid, "user_id": ObjectId(user_id)},
        {"$set": {"chat_history": []}},
    )
    if result.matched_count == 0:
        return jsonify({"error": "Not found"}), 404
    return jsonify({"success": True})

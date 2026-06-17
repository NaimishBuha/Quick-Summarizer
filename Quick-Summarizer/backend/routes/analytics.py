from flask import Blueprint, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId
from datetime import datetime, timedelta, timezone

analytics_bp = Blueprint("analytics", __name__)

@analytics_bp.route("/dashboard", methods=["GET"])
@jwt_required()
def dashboard():
    user_id = get_jwt_identity()
    db = current_app.db
    uid = ObjectId(user_id)

    user = db.users.find_one({"_id": uid}, {"stats": 1})
    stats = user.get("stats", {}) if user else {}

    # Recent 7 days activity
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    recent = list(
        db.summaries.find(
            {"user_id": uid, "created_at": {"$gte": week_ago}},
            {"title": 1, "source_type": 1, "created_at": 1, "stats": 1}
        ).sort("created_at", -1).limit(5)
    )
    for r in recent:
        r["_id"] = str(r["_id"])
        if "created_at" in r:
            r["created_at"] = r["created_at"].isoformat()

    # Most used feature
    pipeline = [
        {"$match": {"user_id": uid}},
        {"$group": {"_id": "$source_type", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 1}
    ]
    top_feature = list(db.summaries.aggregate(pipeline))
    most_used = top_feature[0]["_id"] if top_feature else None

    return jsonify({
        "stats": stats,
        "most_used_feature": most_used,
        "recent_activity": recent
    })

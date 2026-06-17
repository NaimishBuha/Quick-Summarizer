from datetime import datetime, timezone
from bson import ObjectId

def _now():
    return datetime.now(timezone.utc)

# User schema template
def user_schema(email: str, username: str, password_hash: str) -> dict:
    return {
        "email": email.lower(),
        "username": username,
        "password_hash": password_hash,
        "created_at": _now(),
        "updated_at": _now(),
        "settings": {
            "default_language": "en",
            "default_length": "medium",
            "default_mode": "general",
            "theme": "dark"
        },
        "stats": {
            "total_summaries": 0,
            "youtube_count": 0,
            "pdf_count": 0,
            "url_count": 0
        }
    }

# Summary schema template
def summary_schema(user_id, source_type: str, source_ref: str, result: dict,
                   length: str, mode: str, language: str = "en") -> dict:
    return {
        "user_id": ObjectId(user_id) if user_id else None,
        "source_type": source_type,   # youtube | pdf | url
        "source_ref": source_ref,      # url string or filename
        "summary": result["summary"],
        "keywords": result.get("keywords", []),
        "insights": result.get("insights", []),
        "stats": result.get("stats", {}),
        "length": length,
        "mode": mode,
        "language": language,
        "title": _auto_title(source_type, source_ref),
        "created_at": _now(),
        "is_public": False
    }

def _auto_title(source_type: str, source_ref: str) -> str:
    if source_type == "youtube":
        return f"YouTube: {source_ref[-30:]}"
    elif source_type == "pdf":
        return source_ref
    elif source_type == "url":
        from urllib.parse import urlparse
        domain = urlparse(source_ref).netloc
        return f"Article: {domain}"
    return "Summary"

import os
import secrets
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()

_DEBUG = os.getenv("FLASK_DEBUG", "false").lower() == "true"


def _require_secret(env_var: str, dev_fallback_label: str) -> str:
    """Read a secret from the environment with no insecure hardcoded
    fallback. In debug/dev mode, generate a random ephemeral value so local
    development still works without a .env file. In production (DEBUG=false),
    a missing secret raises immediately at startup rather than silently
    falling back to a guessable default."""
    value = os.getenv(env_var)
    if value:
        return value
    if _DEBUG:
        # Random per-process value — fine for local dev, never logged.
        return secrets.token_hex(32)
    raise RuntimeError(
        f"{env_var} is not set. Set it in your environment or .env file "
        f"before starting the app in production. Generate one with: "
        f"python -c \"import secrets; print(secrets.token_hex(32))\""
    )


class Config:
    # Security — no insecure hardcoded fallbacks. See _require_secret above.
    SECRET_KEY = _require_secret("SECRET_KEY", "flask-secret")
    JWT_SECRET_KEY = _require_secret("JWT_SECRET_KEY", "jwt-secret")
    # flask-jwt-extended requires JWT_ACCESS_TOKEN_EXPIRES to be a timedelta (or False)
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=int(os.getenv("JWT_EXPIRES_HOURS", 24)))

    # AI
    GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")

    # Database
    MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
    DB_NAME = os.getenv("DB_NAME", "quick_summarizer")

    # CORS
    ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")

    # App
    DEBUG = _DEBUG
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16MB upload limit

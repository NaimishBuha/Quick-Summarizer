from flask import Flask
from flask.json.provider import DefaultJSONProvider
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from pymongo import MongoClient
from bson import ObjectId
from datetime import datetime
from config.settings import Config
from middleware.rate_limit import limiter
from routes.auth import auth_bp
from routes.summarize import summarize_bp
from routes.history import history_bp
from routes.analytics import analytics_bp
from routes.chat import chat_bp
import os


class MongoJSONProvider(DefaultJSONProvider):
    """Safety net: auto-convert ObjectId/datetime if a route forgets to."""
    @staticmethod
    def default(obj):
        if isinstance(obj, ObjectId):
            return str(obj)
        if isinstance(obj, datetime):
            return obj.isoformat()
        return DefaultJSONProvider.default(obj)


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    app.json = MongoJSONProvider(app)

    # Extensions
    CORS(app, resources={r"/api/*": {"origins": Config.ALLOWED_ORIGINS}})
    JWTManager(app)
    limiter.init_app(app)
    limiter.default_limits = ["200 per hour"]  # generous global default

    # MongoDB
    client = MongoClient(Config.MONGO_URI, serverSelectionTimeoutMS=5000)
    app.db = client[Config.DB_NAME]

    # Indexes (safe to call repeatedly — no-op if already present). These
    # are a performance optimization, not a correctness requirement, so a
    # transient connection issue here should not crash the whole app —
    # queries still work without indexes, just slower until the next
    # successful attempt (e.g. on the next deploy/restart).
    try:
        app.db.users.create_index("email", unique=True)
        app.db.summaries.create_index([("user_id", 1), ("created_at", -1)])
        app.db.summaries.create_index([("user_id", 1), ("source_type", 1)])
    except Exception as e:
        app.logger.warning(f"Could not create MongoDB indexes at startup: {e}")

    # Blueprints
    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(summarize_bp, url_prefix="/api/summarize")
    app.register_blueprint(history_bp, url_prefix="/api/history")
    app.register_blueprint(analytics_bp, url_prefix="/api/analytics")
    app.register_blueprint(chat_bp, url_prefix="/api/chat")

    @app.route("/api/health")
    def health():
        return {"status": "ok", "version": "2.0.0"}

    @app.errorhandler(404)
    def not_found(e):
        return {"error": "Resource not found"}, 404

    @app.errorhandler(413)
    def too_large(e):
        return {"error": "File too large. Maximum upload size is 16MB."}, 413

    @app.errorhandler(429)
    def rate_limited(e):
        return {"error": "Too many requests. Please slow down and try again shortly."}, 429

    @app.errorhandler(500)
    def server_error(e):
        return {"error": "Internal server error"}, 500

    return app

if __name__ == "__main__":
    app = create_app()
    app.run(debug=Config.DEBUG, host="0.0.0.0", port=int(os.getenv("PORT", 5000)))

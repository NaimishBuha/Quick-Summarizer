from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
from models.schemas import user_schema
from middleware.rate_limit import limiter
import re

auth_bp = Blueprint("auth", __name__)

def validate_email(email):
    return re.match(r"[^@]+@[^@]+\.[^@]+", email)

def validate_password(password):
    """Require at least 8 characters with both a letter and a number.
    Length alone is weak — this blocks trivial passwords like
    'aaaaaaaa' while staying simple enough not to frustrate users."""
    if len(password) < 8:
        return "Password must be at least 8 characters"
    if not re.search(r"[A-Za-z]", password):
        return "Password must contain at least one letter"
    if not re.search(r"[0-9]", password):
        return "Password must contain at least one number"
    return None

def validate_username(username):
    if not (3 <= len(username) <= 30):
        return "Username must be between 3 and 30 characters"
    if not re.match(r"^[A-Za-z0-9_-]+$", username):
        return "Username can only contain letters, numbers, hyphens, and underscores"
    return None

@auth_bp.route("/register", methods=["POST"])
@limiter.limit("10 per hour")
def register():
    data = request.get_json(silent=True) or {}
    email = data.get("email", "").strip()
    username = data.get("username", "").strip()
    password = data.get("password", "")

    if not email or not username or not password:
        return jsonify({"error": "All fields required"}), 400
    if not validate_email(email):
        return jsonify({"error": "Invalid email"}), 400

    username_error = validate_username(username)
    if username_error:
        return jsonify({"error": username_error}), 400

    password_error = validate_password(password)
    if password_error:
        return jsonify({"error": password_error}), 400

    db = current_app.db
    if db.users.find_one({"email": email.lower()}):
        return jsonify({"error": "Email already registered"}), 409

    user = user_schema(email, username, generate_password_hash(password))
    result = db.users.insert_one(user)
    token = create_access_token(identity=str(result.inserted_id))
    return jsonify({"token": token, "username": username, "email": email}), 201

@auth_bp.route("/login", methods=["POST"])
@limiter.limit("15 per 15 minutes")
def login():
    data = request.get_json(silent=True) or {}
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    db = current_app.db
    user = db.users.find_one({"email": email})
    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Invalid credentials"}), 401

    token = create_access_token(identity=str(user["_id"]))
    return jsonify({
        "token": token,
        "username": user["username"],
        "email": user["email"],
        "settings": user.get("settings", {})
    })

@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():
    from bson import ObjectId
    user_id = get_jwt_identity()
    db = current_app.db
    user = db.users.find_one({"_id": ObjectId(user_id)}, {"password_hash": 0})
    if not user:
        return jsonify({"error": "User not found"}), 404
    user["_id"] = str(user["_id"])
    return jsonify(user)

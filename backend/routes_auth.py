import re

from flask import Blueprint, g, jsonify
from werkzeug.security import check_password_hash, generate_password_hash

from db import one, query, run
from security import auth_required, body, error, rate_limit, tokens

bp = Blueprint("auth", __name__, url_prefix="/api/auth")
USERNAME_RE = re.compile(r"^[a-zA-Z0-9_]{3,24}$")


def public_user(u):
    return {
        "id": u["id"],
        "username": u["username"],
        "country": u["country"],
        "conditionId": u["condition_id"],
        "bio": u["bio"],
        "createdAt": u["created_at"],
    }


@bp.post("/register")
@rate_limit(15 * 60, 30, "Too many attempts, try again in a few minutes")
def register():
    data = body()
    username = str(data.get("username") or "")
    password = data.get("password")
    country = str(data.get("country") or "").strip()[:60] or None
    condition_id = data.get("conditionId") or None

    if not USERNAME_RE.match(username):
        return error("Nickname must be 3-24 letters, numbers or underscores")
    if not isinstance(password, str) or len(password) < 8:
        return error("Password must be at least 8 characters")
    if condition_id and not one("SELECT 1 AS x FROM conditions WHERE id = ?", (condition_id,)):
        return error("Unknown condition")
    if one("SELECT 1 AS x FROM users WHERE username = ?", (username,)):
        return error("That nickname is taken", 409)

    cur = run(
        "INSERT INTO users (username, password_hash, country, condition_id) VALUES (?, ?, ?, ?)",
        (username, generate_password_hash(password, method="pbkdf2:sha256"), country, condition_id),
    )
    user_id = cur.lastrowid

    # Put the new member into their condition's worldwide support group right away.
    if condition_id:
        grp = one(
            "SELECT id FROM groups WHERE condition_id = ? AND country IS NULL AND kind = 'support' ORDER BY id LIMIT 1",
            (condition_id,),
        )
        if grp:
            run("INSERT OR IGNORE INTO group_members (user_id, group_id) VALUES (?, ?)", (user_id, grp["id"]))

    user = one("SELECT * FROM users WHERE id = ?", (user_id,))
    return jsonify({"token": tokens.make(user_id), "user": public_user(user)}), 201


@bp.post("/login")
@rate_limit(15 * 60, 30, "Too many attempts, try again in a few minutes")
def login():
    data = body()
    user = one("SELECT * FROM users WHERE username = ?", (str(data.get("username") or ""),))
    if not user or not check_password_hash(user["password_hash"], str(data.get("password") or "")):
        return error("Wrong nickname or password", 401)
    return jsonify({"token": tokens.make(user["id"]), "user": public_user(user)})


@bp.get("/me")
@auth_required
def me():
    user = one("SELECT * FROM users WHERE id = ?", (g.user_id,))
    if not user:
        return error("Account not found", 401)
    return jsonify({"user": public_user(user)})

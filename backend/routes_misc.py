from flask import Blueprint, g, jsonify

from db import one, run
from security import auth_required, body, error, rate_limit

bp = Blueprint("misc", __name__, url_prefix="/api")

PROFILE_COLUMNS = "id, username, country, condition_id AS conditionId, bio, created_at AS createdAt"


@bp.get("/users/<int:uid>")
@auth_required
def get_user(uid):
    u = one(f"SELECT {PROFILE_COLUMNS} FROM users WHERE id = ?", (uid,))
    if not u:
        return error("Person not found", 404)
    if one("SELECT 1 AS x FROM blocks WHERE blocker_id = ? AND blocked_id = ?", (uid, g.user_id)):
        return error("Person not found", 404)
    return jsonify(u)


@bp.put("/me")
@auth_required
def update_me():
    data = body()
    condition_id = data.get("conditionId") or None
    if condition_id and not one("SELECT 1 AS x FROM conditions WHERE id = ?", (condition_id,)):
        return error("Unknown condition")
    run(
        "UPDATE users SET bio = ?, country = ?, condition_id = ? WHERE id = ?",
        (str(data.get("bio") or "").strip()[:300], str(data.get("country") or "").strip()[:60] or None, condition_id, g.user_id),
    )
    return jsonify({"user": one(f"SELECT {PROFILE_COLUMNS} FROM users WHERE id = ?", (g.user_id,))})


@bp.post("/reports")
@auth_required
@rate_limit(60, 10)
def report():
    data = body()
    target_type = data.get("targetType")
    target_id = data.get("targetId")
    if target_type not in ("message", "video", "user", "event", "dm") or not isinstance(target_id, int) or isinstance(target_id, bool):
        return error("Invalid report")
    reason = str(data.get("reason") or "").strip()[:500]
    if len(reason) < 3:
        return error("Please tell us briefly what is wrong")
    run("INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES (?, ?, ?, ?)",
        (g.user_id, target_type, target_id, reason))
    return jsonify({"ok": True}), 201


@bp.post("/blocks/<int:uid>")
@auth_required
def block(uid):
    if uid == g.user_id:
        return error("Cannot block that user")
    run("INSERT OR IGNORE INTO blocks (blocker_id, blocked_id) VALUES (?, ?)", (g.user_id, uid))
    return jsonify({"ok": True})


@bp.get("/stats")
def stats():
    def count(sql):
        return one(sql)["c"]
    return jsonify({
        "members": count("SELECT COUNT(*) AS c FROM users"),
        "countries": count("SELECT COUNT(DISTINCT country) AS c FROM users WHERE country IS NOT NULL AND country != ''"),
        "groups": count("SELECT COUNT(*) AS c FROM groups WHERE kind = 'support'"),
        "videos": count("SELECT COUNT(*) AS c FROM videos"),
        "seminars": count("SELECT COUNT(*) AS c FROM events WHERE datetime(starts_at, '+' || duration_min || ' minutes') >= datetime('now')"),
    })

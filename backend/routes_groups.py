from flask import Blueprint, g, jsonify, request

from db import one, query, run
from security import auth_required, body, error, rate_limit

bp = Blueprint("groups", __name__, url_prefix="/api")


@bp.get("/conditions")
def conditions():
    return jsonify(query("SELECT id, name, icon, description FROM conditions ORDER BY name"))


@bp.get("/groups")
def list_groups():
    kind = "celebration" if request.args.get("kind") == "celebration" else "support"
    where = ["g.kind = ?"]
    args = [g.user_id or 0, kind]
    if request.args.get("condition"):
        where.append("g.condition_id = ?")
        args.append(request.args["condition"])
    country = request.args.get("country")
    if country == "worldwide":
        where.append("g.country IS NULL")
    elif country:
        where.append("g.country = ?")
        args.append(country)
    q = request.args.get("q")
    if q:
        where.append("(g.name LIKE ? OR g.description LIKE ?)")
        args += [f"%{q}%", f"%{q}%"]

    rows = query(f"""
        SELECT g.id, g.name, g.description, g.country, g.kind, g.condition_id AS conditionId,
          (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS memberCount,
          EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.user_id = ?) AS joined
        FROM groups g
        WHERE {' AND '.join(where)}
        ORDER BY memberCount DESC, g.id ASC
        LIMIT 200
    """, args)
    for r in rows:
        r["joined"] = bool(r["joined"])
    return jsonify(rows)


@bp.post("/groups")
@auth_required
def create_group():
    data = body()
    kind = "celebration" if data.get("kind") == "celebration" else "support"
    condition_id = "all" if kind == "celebration" else data.get("conditionId")
    if not one("SELECT 1 AS x FROM conditions WHERE id = ?", (condition_id,)):
        return error("Choose a condition")
    name = str(data.get("name") or "").strip()
    if len(name) < 3 or len(name) > 60:
        return error("Group name must be 3-60 characters")
    country = str(data.get("country") or "").strip()[:60] or None
    cur = run(
        "INSERT INTO groups (condition_id, name, description, country, kind, created_by) VALUES (?, ?, ?, ?, ?, ?)",
        (condition_id, name, str(data.get("description") or "")[:300], country, kind, g.user_id),
    )
    run("INSERT INTO group_members (user_id, group_id) VALUES (?, ?)", (g.user_id, cur.lastrowid))
    return jsonify({"id": cur.lastrowid}), 201


@bp.post("/groups/<int:gid>/join")
@auth_required
def join_group(gid):
    if not one("SELECT id FROM groups WHERE id = ?", (gid,)):
        return error("Group not found", 404)
    run("INSERT OR IGNORE INTO group_members (user_id, group_id) VALUES (?, ?)", (g.user_id, gid))
    return jsonify({"ok": True})


@bp.post("/groups/<int:gid>/leave")
@auth_required
def leave_group(gid):
    run("DELETE FROM group_members WHERE user_id = ? AND group_id = ?", (g.user_id, gid))
    return jsonify({"ok": True})


@bp.get("/groups/<int:gid>")
@auth_required
def get_group(gid):
    row = one("""
        SELECT g.id, g.name, g.description, g.country, g.kind, g.condition_id AS conditionId,
          (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS memberCount,
          EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.user_id = ?) AS joined
        FROM groups g WHERE g.id = ?
    """, (g.user_id, gid))
    if not row:
        return error("Group not found", 404)
    row["joined"] = bool(row["joined"])
    return jsonify(row)


@bp.get("/groups/<int:gid>/messages")
@auth_required
def list_messages(gid):
    after = request.args.get("after", type=int) or 0
    rows = query("""
        SELECT m.id, m.text, m.created_at AS createdAt, u.id AS userId, u.username, u.country,
          (SELECT COUNT(*) FROM message_cheers c WHERE c.message_id = m.id) AS cheers,
          EXISTS (SELECT 1 FROM message_cheers c WHERE c.message_id = m.id AND c.user_id = ?) AS cheered
        FROM messages m JOIN users u ON u.id = m.user_id
        WHERE m.group_id = ? AND m.id > ?
          AND m.user_id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?)
        ORDER BY m.id DESC LIMIT 100
    """, (g.user_id, gid, after, g.user_id))
    rows.reverse()
    for r in rows:
        r["cheered"] = bool(r["cheered"])
    return jsonify(rows)


@bp.post("/groups/<int:gid>/messages")
@auth_required
@rate_limit(10, 8, "You are sending messages very fast, wait a moment")
def post_message(gid):
    text = str(body().get("text") or "").strip()
    if not text:
        return error("Write something first")
    if len(text) > 1000:
        return error("Messages can be up to 1000 characters")
    if not one("SELECT 1 AS x FROM group_members WHERE user_id = ? AND group_id = ?", (g.user_id, gid)):
        return error("Join the group to post", 403)
    cur = run("INSERT INTO messages (group_id, user_id, text) VALUES (?, ?, ?)", (gid, g.user_id, text))
    return jsonify({"id": cur.lastrowid}), 201


@bp.post("/messages/<int:mid>/cheer")
@auth_required
def cheer(mid):
    if not one("SELECT id FROM messages WHERE id = ?", (mid,)):
        return error("Message not found", 404)
    removed = run("DELETE FROM message_cheers WHERE user_id = ? AND message_id = ?", (g.user_id, mid)).rowcount
    if not removed:
        run("INSERT INTO message_cheers (user_id, message_id) VALUES (?, ?)", (g.user_id, mid))
    count = one("SELECT COUNT(*) AS c FROM message_cheers WHERE message_id = ?", (mid,))["c"]
    return jsonify({"cheered": not removed, "cheers": count})

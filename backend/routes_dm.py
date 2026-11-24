from flask import Blueprint, g, jsonify, request

from db import one, query, run
from security import auth_required, body, error, rate_limit

bp = Blueprint("dm", __name__, url_prefix="/api")


def is_blocked(a, b):
    return bool(one(
        "SELECT 1 AS x FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)",
        (a, b, b, a),
    ))


def get_conversation(cid, user_id):
    """Load a conversation only if the logged-in person is one of its two people."""
    c = one("SELECT * FROM conversations WHERE id = ? AND (user_a = ? OR user_b = ?)", (cid, user_id, user_id))
    if not c:
        return None
    c["other_id"] = c["user_b"] if c["user_a"] == user_id else c["user_a"]
    return c


@bp.get("/dm")
@auth_required
def inbox():
    me = g.user_id
    rows = query("""
        SELECT c.id, c.status, c.initiator_id AS initiatorId, c.created_at AS createdAt,
          u.id AS otherId, u.username AS otherName, u.country AS otherCountry,
          (SELECT text FROM dm_messages WHERE conversation_id = c.id ORDER BY id DESC LIMIT 1) AS lastText,
          (SELECT created_at FROM dm_messages WHERE conversation_id = c.id ORDER BY id DESC LIMIT 1) AS lastAt,
          (SELECT COUNT(*) FROM dm_messages d WHERE d.conversation_id = c.id AND d.sender_id != ?
            AND d.id > COALESCE((SELECT last_read_id FROM dm_reads r WHERE r.user_id = ? AND r.conversation_id = c.id), 0)) AS unread
        FROM conversations c
        JOIN users u ON u.id = CASE WHEN c.user_a = ? THEN c.user_b ELSE c.user_a END
        WHERE (c.user_a = ? OR c.user_b = ?)
          AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ? AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = ?))
        ORDER BY COALESCE(lastAt, c.created_at) DESC
        LIMIT 100
    """, (me,) * 7)
    for r in rows:
        # A request is waiting for me when someone else started it and I have not accepted yet.
        r["isRequest"] = r["status"] == "pending" and r["initiatorId"] != me
    return jsonify(rows)


@bp.get("/dm/unread")
@auth_required
def unread():
    me = g.user_id
    row = one("""
        SELECT COUNT(*) AS c FROM dm_messages d
        JOIN conversations c ON c.id = d.conversation_id
        WHERE (c.user_a = ? OR c.user_b = ?) AND d.sender_id != ?
          AND d.id > COALESCE((SELECT last_read_id FROM dm_reads r WHERE r.user_id = ? AND r.conversation_id = c.id), 0)
          AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.blocker_id = ? AND b.blocked_id = d.sender_id)
    """, (me, me, me, me, me))
    return jsonify({"count": row["c"]})


@bp.post("/dm/with/<int:other>")
@auth_required
def start_conversation(other):
    me = g.user_id
    if other == me:
        return error("You cannot message yourself")
    if not one("SELECT 1 AS x FROM users WHERE id = ?", (other,)):
        return error("Person not found", 404)
    if is_blocked(me, other):
        return error("You cannot message this person", 403)
    a, b = (me, other) if me < other else (other, me)
    c = one("SELECT id, status FROM conversations WHERE user_a = ? AND user_b = ?", (a, b))
    if not c:
        cur = run("INSERT INTO conversations (user_a, user_b, initiator_id) VALUES (?, ?, ?)", (a, b, me))
        c = {"id": cur.lastrowid, "status": "pending"}
    return jsonify(c)


@bp.get("/dm/<int:cid>")
@auth_required
def conversation_info(cid):
    c = get_conversation(cid, g.user_id)
    if not c:
        return error("Conversation not found", 404)
    if is_blocked(g.user_id, c["other_id"]):
        return error("This conversation is not available", 403)
    other = one("SELECT id, username, country, bio FROM users WHERE id = ?", (c["other_id"],))
    intro_sent = bool(one(
        "SELECT 1 AS x FROM dm_messages WHERE conversation_id = ? AND sender_id = ?", (c["id"], c["initiator_id"])
    ))
    return jsonify({
        "id": c["id"],
        "status": c["status"],
        "initiatorId": c["initiator_id"],
        "isRequest": c["status"] == "pending" and c["initiator_id"] != g.user_id,
        "waitingForOther": c["status"] == "pending" and c["initiator_id"] == g.user_id and intro_sent,
        "other": other,
    })


@bp.get("/dm/<int:cid>/messages")
@auth_required
def list_dm_messages(cid):
    c = get_conversation(cid, g.user_id)
    if not c or is_blocked(g.user_id, c["other_id"]):
        return error("Conversation not found", 404)
    after = request.args.get("after", type=int) or 0
    rows = query("""
        SELECT id, sender_id AS senderId, text, created_at AS createdAt
        FROM dm_messages WHERE conversation_id = ? AND id > ? ORDER BY id DESC LIMIT 200
    """, (c["id"], after))
    rows.reverse()
    if rows:
        run("""INSERT INTO dm_reads (user_id, conversation_id, last_read_id) VALUES (?, ?, ?)
               ON CONFLICT (user_id, conversation_id) DO UPDATE SET last_read_id = MAX(last_read_id, excluded.last_read_id)""",
            (g.user_id, c["id"], rows[-1]["id"]))
    return jsonify(rows)


@bp.post("/dm/<int:cid>/messages")
@auth_required
@rate_limit(10, 8, "You are sending messages very fast, wait a moment")
def send_dm(cid):
    c = get_conversation(cid, g.user_id)
    if not c:
        return error("Conversation not found", 404)
    if is_blocked(g.user_id, c["other_id"]):
        return error("You cannot message this person", 403)
    text = str(body().get("text") or "").strip()
    if not text:
        return error("Write something first")
    if len(text) > 1000:
        return error("Messages can be up to 1000 characters")

    if c["status"] == "pending":
        if c["initiator_id"] == g.user_id:
            # Until the other person accepts, only one introduction message is allowed.
            if one("SELECT 1 AS x FROM dm_messages WHERE conversation_id = ? AND sender_id = ?", (c["id"], g.user_id)):
                return error("Your message request is waiting. You can chat once they accept.", 403)
        else:
            # Replying to a request counts as accepting it.
            run("UPDATE conversations SET status = 'accepted' WHERE id = ?", (c["id"],))
    cur = run("INSERT INTO dm_messages (conversation_id, sender_id, text) VALUES (?, ?, ?)", (c["id"], g.user_id, text))
    return jsonify({"id": cur.lastrowid}), 201


@bp.post("/dm/<int:cid>/accept")
@auth_required
def accept_request(cid):
    c = get_conversation(cid, g.user_id)
    if not c or c["initiator_id"] == g.user_id:
        return error("Request not found", 404)
    run("UPDATE conversations SET status = 'accepted' WHERE id = ?", (c["id"],))
    return jsonify({"ok": True})


@bp.post("/dm/<int:cid>/decline")
@auth_required
def decline_request(cid):
    c = get_conversation(cid, g.user_id)
    if not c or c["initiator_id"] == g.user_id:
        return error("Request not found", 404)
    if body().get("block"):
        run("INSERT OR IGNORE INTO blocks (blocker_id, blocked_id) VALUES (?, ?)", (g.user_id, c["other_id"]))
    run("DELETE FROM conversations WHERE id = ?", (c["id"],))
    return jsonify({"ok": True})

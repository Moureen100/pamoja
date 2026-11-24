import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

from flask import Blueprint, current_app, g, jsonify, request

from db import one, query, run
from security import auth_required, body, error

bp = Blueprint("events", __name__, url_prefix="/api")

SELECT = """
  SELECT e.id, e.title, e.description, e.condition_id AS conditionId, e.starts_at AS startsAt,
    e.duration_min AS durationMin, e.join_url AS joinUrl, e.host_id AS hostId,
    u.username AS hostName, u.country AS hostCountry,
    (SELECT COUNT(*) FROM event_rsvps r WHERE r.event_id = e.id) AS attendeeCount,
    EXISTS (SELECT 1 FROM event_rsvps r WHERE r.event_id = e.id AND r.user_id = ?) AS going
  FROM events e JOIN users u ON u.id = e.host_id
"""
ENDED = "datetime(e.starts_at, '+' || e.duration_min || ' minutes') < datetime('now')"


def shape(row):
    """The meeting link is only shown to the host and to people who said they are coming."""
    going = bool(row["going"])
    is_host = row["hostId"] == g.user_id
    row["going"] = going
    row["isHost"] = is_host
    if not (going or is_host):
        row["joinUrl"] = None
    return row


def parse_start(value):
    """Turn the browser's ISO time into UTC, or None if it is not a valid time."""
    try:
        text = str(value).strip()
        if text.endswith("Z"):
            text = text[:-1] + "+00:00"
        d = datetime.fromisoformat(text)
        if d.tzinfo is None:
            d = d.replace(tzinfo=timezone.utc)
        return d.astimezone(timezone.utc)
    except (ValueError, TypeError):
        return None


@bp.get("/events")
def list_events():
    past = request.args.get("when") == "past"
    where = [ENDED if past else "NOT (" + ENDED + ")"]
    args = [g.user_id or 0]
    if request.args.get("condition"):
        where.append("e.condition_id = ?")
        args.append(request.args["condition"])
    order = "DESC" if past else "ASC"
    rows = query(f"{SELECT} WHERE {' AND '.join(where)} ORDER BY e.starts_at {order} LIMIT 60", args)
    return jsonify([shape(r) for r in rows])


@bp.get("/events/<int:eid>")
def get_event(eid):
    row = one(f"{SELECT} WHERE e.id = ?", (g.user_id or 0, eid))
    if not row:
        return error("Seminar not found", 404)
    return jsonify(shape(row))


@bp.post("/events")
@auth_required
def create_event():
    # Limit counts only seminars actually created, so a typo never uses up someone's allowance.
    made_today = one("SELECT COUNT(*) AS c FROM events WHERE host_id = ? AND created_at >= datetime('now', '-1 day')", (g.user_id,))["c"]
    if made_today >= 5:
        return error("You can host up to 5 seminars a day", 429)
    data = body()
    title = str(data.get("title") or "").strip()
    if len(title) < 5 or len(title) > 120:
        return error("Title must be 5-120 characters")

    start = parse_start(data.get("startsAt"))
    if start is None:
        return error("Choose a start date and time")
    now = datetime.now(timezone.utc)
    if start < now - timedelta(minutes=5):
        return error("The start time is in the past")
    if start > now + timedelta(days=365):
        return error("Seminars can be scheduled up to a year ahead")

    try:
        duration = int(data.get("durationMin") or 60)
    except (ValueError, TypeError):
        duration = 0
    if duration < 15 or duration > 240:
        return error("Length must be between 15 and 240 minutes")

    cond = data.get("conditionId") or "all"
    if not one("SELECT 1 AS x FROM conditions WHERE id = ?", (cond,)):
        return error("Unknown condition")

    url = str(data.get("joinUrl") or "").strip()
    if url:
        parsed = urlparse(url)
        if parsed.scheme != "https" or not parsed.netloc or len(url) > 300:
            return error("The meeting link must be a valid https:// link")

    cur = run(
        "INSERT INTO events (host_id, title, description, condition_id, starts_at, duration_min, join_url) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (g.user_id, title, str(data.get("description") or "").strip()[:2000], cond,
         start.strftime("%Y-%m-%d %H:%M:%S"), duration, url),
    )
    eid = cur.lastrowid
    # No link given: create a free Jitsi Meet room with an unguessable name.
    if not url:
        room = f"{current_app.config['BRAND_SLUG']}-{eid}-{secrets.token_hex(5)}"
        run("UPDATE events SET join_url = ? WHERE id = ?", (f"https://meet.jit.si/{room}", eid))
    run("INSERT INTO event_rsvps (user_id, event_id) VALUES (?, ?)", (g.user_id, eid))
    return jsonify({"id": eid}), 201


@bp.post("/events/<int:eid>/rsvp")
@auth_required
def rsvp(eid):
    if not one("SELECT id FROM events WHERE id = ?", (eid,)):
        return error("Seminar not found", 404)
    removed = run("DELETE FROM event_rsvps WHERE user_id = ? AND event_id = ?", (g.user_id, eid)).rowcount
    if not removed:
        run("INSERT INTO event_rsvps (user_id, event_id) VALUES (?, ?)", (g.user_id, eid))
    count = one("SELECT COUNT(*) AS c FROM event_rsvps WHERE event_id = ?", (eid,))["c"]
    return jsonify({"going": not removed, "attendeeCount": count})


@bp.delete("/events/<int:eid>")
@auth_required
def delete_event(eid):
    if not run("DELETE FROM events WHERE id = ? AND host_id = ?", (eid, g.user_id)).rowcount:
        return error("Seminar not found", 404)
    return jsonify({"ok": True})

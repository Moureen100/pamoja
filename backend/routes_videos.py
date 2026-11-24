import os
import secrets
from pathlib import Path

from flask import Blueprint, current_app, g, jsonify, request, send_from_directory

from db import one, query, run
from security import auth_required, error

bp = Blueprint("videos", __name__)

ALLOWED = {"video/mp4": ".mp4", "video/webm": ".webm", "video/quicktime": ".mov"}
# The first bytes of real video files. We check these so a renamed document cannot be uploaded as a video.
MP4_MOV_MARKERS = (b"ftyp", b"moov", b"mdat", b"free", b"wide", b"skip", b"pnot")
WEBM_MAGIC = b"\x1a\x45\xdf\xa3"

SELECT = """
  SELECT v.id, v.title, v.description, v.condition_id AS conditionId, v.filename, v.mime, v.size,
    v.created_at AS createdAt, u.id AS userId, u.username, u.country,
    (SELECT COUNT(*) FROM video_likes l WHERE l.video_id = v.id) AS likes,
    EXISTS (SELECT 1 FROM video_likes l WHERE l.video_id = v.id AND l.user_id = ?) AS liked
  FROM videos v JOIN users u ON u.id = v.user_id
"""


def shape(row):
    row["liked"] = bool(row["liked"])
    row["url"] = f"/uploads/{row.pop('filename')}"
    return row


def looks_like_video(head, mime):
    if mime == "video/webm":
        return head.startswith(WEBM_MAGIC)
    return head[4:8] in MP4_MOV_MARKERS


@bp.get("/uploads/<path:filename>")
def serve_video(filename):
    # conditional=True gives browsers Range support, so videos can be skipped through.
    resp = send_from_directory(current_app.config["UPLOAD_DIR"], filename, conditional=True, max_age=7 * 24 * 3600)
    return resp


@bp.get("/api/videos")
def list_videos():
    where = []
    args = [g.user_id or 0]
    if request.args.get("condition"):
        where.append("v.condition_id = ?")
        args.append(request.args["condition"])
    q = request.args.get("q")
    if q:
        where.append("(v.title LIKE ? OR v.description LIKE ?)")
        args += [f"%{q}%", f"%{q}%"]
    clause = ("WHERE " + " AND ".join(where)) if where else ""
    rows = query(f"{SELECT} {clause} ORDER BY v.id DESC LIMIT 60", args)
    return jsonify([shape(r) for r in rows])


@bp.get("/api/videos/<int:vid>")
def get_video(vid):
    row = one(f"{SELECT} WHERE v.id = ?", (g.user_id or 0, vid))
    if not row:
        return error("Video not found", 404)
    return jsonify(shape(row))


@bp.post("/api/videos")
@auth_required
def upload_video():
    # Limit counts only videos actually uploaded, so a rejected file never uses up someone's allowance.
    uploaded = one("SELECT COUNT(*) AS c FROM videos WHERE user_id = ? AND created_at >= datetime('now', '-1 hour')", (g.user_id,))["c"]
    if uploaded >= 10:
        return error("Upload limit reached, try again later", 429)
    max_mb = current_app.config["MAX_VIDEO_MB"]
    file = request.files.get("video")
    if not file or not file.filename:
        return error("Choose a video file")
    if file.mimetype not in ALLOWED:
        return error("Only MP4, WebM or MOV videos are allowed")

    title = str(request.form.get("title") or "").strip()
    condition_id = request.form.get("conditionId") or None
    problem = None
    if len(title) < 3 or len(title) > 100:
        problem = "Title must be 3-100 characters"
    elif condition_id and not one("SELECT 1 AS x FROM conditions WHERE id = ?", (condition_id,)):
        problem = "Unknown condition"
    elif not looks_like_video(file.stream.read(16), file.mimetype):
        problem = "That file does not look like a real video"
    if problem:
        return error(problem)
    file.stream.seek(0)

    # Random name and an extension we pick ourselves, never the user's own filename.
    filename = secrets.token_hex(16) + ALLOWED[file.mimetype]
    path = Path(current_app.config["UPLOAD_DIR"]) / filename
    file.save(path)
    size = os.path.getsize(path)
    if size > max_mb * 1024 * 1024:
        path.unlink(missing_ok=True)
        return error(f"Video is too large (max {max_mb} MB)")

    cur = run(
        "INSERT INTO videos (user_id, title, description, condition_id, filename, mime, size) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (g.user_id, title, str(request.form.get("description") or "")[:1000], condition_id, filename, file.mimetype, size),
    )
    return jsonify({"id": cur.lastrowid}), 201


@bp.post("/api/videos/<int:vid>/like")
@auth_required
def like_video(vid):
    if not one("SELECT id FROM videos WHERE id = ?", (vid,)):
        return error("Video not found", 404)
    removed = run("DELETE FROM video_likes WHERE user_id = ? AND video_id = ?", (g.user_id, vid)).rowcount
    if not removed:
        run("INSERT INTO video_likes (user_id, video_id) VALUES (?, ?)", (g.user_id, vid))
    likes = one("SELECT COUNT(*) AS c FROM video_likes WHERE video_id = ?", (vid,))["c"]
    return jsonify({"liked": not removed, "likes": likes})


@bp.delete("/api/videos/<int:vid>")
@auth_required
def delete_video(vid):
    v = one("SELECT * FROM videos WHERE id = ? AND user_id = ?", (vid, g.user_id))
    if not v:
        return error("Video not found", 404)
    run("DELETE FROM videos WHERE id = ?", (vid,))
    (Path(current_app.config["UPLOAD_DIR"]) / v["filename"]).unlink(missing_ok=True)
    return jsonify({"ok": True})

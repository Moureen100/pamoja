"""Pamoja: the whole website in one Flask app (API + the built website + uploaded videos).

Run it with:   python backend/app.py      then open http://localhost:4000
"""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # lets "import db" work however it is started

from flask import Flask, jsonify, request, send_from_directory  # noqa: E402

import db  # noqa: E402
import security  # noqa: E402
from routes_auth import bp as auth_bp  # noqa: E402
from routes_dm import bp as dm_bp  # noqa: E402
from routes_events import bp as events_bp  # noqa: E402
from routes_groups import bp as groups_bp  # noqa: E402
from routes_misc import bp as misc_bp  # noqa: E402
from routes_videos import bp as videos_bp  # noqa: E402

BASE = Path(__file__).resolve().parent
ROOT = BASE.parent


def create_app(overrides=None):
    app = Flask(__name__, static_folder=None)
    max_mb = int(os.environ.get("MAX_VIDEO_MB", "100"))
    app.config.update(
        DB_FILE=os.environ.get("DB_FILE") or str(BASE / "data.sqlite"),
        UPLOAD_DIR=os.environ.get("UPLOAD_DIR") or str(BASE / "uploads"),
        FRONTEND_DIR=os.environ.get("FRONTEND_DIR") or str(ROOT / "site"),
        BRAND_SLUG=os.environ.get("BRAND_SLUG", "Pamoja"),
        CORS_ORIGINS=os.environ.get("CORS_ORIGINS", ""),
        MAX_VIDEO_MB=max_mb,
        MAX_CONTENT_LENGTH=(max_mb + 2) * 1024 * 1024,
        SECRET=os.environ.get("JWT_SECRET"),
    )
    app.config.update(overrides or {})

    Path(app.config["UPLOAD_DIR"]).mkdir(parents=True, exist_ok=True)
    db.init_db(app.config["DB_FILE"])
    security.tokens.init(security.load_secret(app.config["SECRET"]))

    app.teardown_appcontext(db.close_db)
    app.before_request(security.identify_user)

    for bp in (auth_bp, groups_bp, dm_bp, events_bp, videos_bp, misc_bp):
        app.register_blueprint(bp)

    @app.after_request
    def add_headers(resp):
        resp.headers["X-Content-Type-Options"] = "nosniff"
        if request.path.startswith("/api/"):
            resp.headers["Cache-Control"] = "no-store"
        origin = request.headers.get("Origin")
        configured_origins = app.config["CORS_ORIGINS"]
        if isinstance(configured_origins, str):
            configured_origins = configured_origins.split(",")
        allowed_origins = {str(value).strip().rstrip("/") for value in configured_origins if str(value).strip()}
        if origin and origin.rstrip("/") in allowed_origins and (
            request.path.startswith("/api/") or request.path.startswith("/uploads/")
        ):
            resp.headers["Access-Control-Allow-Origin"] = origin
            resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
            resp.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
            resp.headers.add("Vary", "Origin")
        return resp

    # ---- errors always come back as JSON for the API ----
    @app.errorhandler(413)
    def too_large(_e):
        return jsonify({"error": f"Video is too large (max {app.config['MAX_VIDEO_MB']} MB)"}), 413

    @app.errorhandler(405)
    def not_allowed(_e):
        return jsonify({"error": "Not found"}), 405

    @app.errorhandler(500)
    def server_error(_e):
        return jsonify({"error": "Something went wrong on our side"}), 500

    @app.route("/api/<path:_rest>", methods=["GET", "POST", "PUT", "DELETE"])
    def api_not_found(_rest):
        return jsonify({"error": "Not found"}), 404

    # ---- the website itself (built React app) ----
    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def website(path):
        site = Path(app.config["FRONTEND_DIR"])
        if not (site / "index.html").exists():
            return ("The website files were not found. Make sure the 'site' folder is next to 'backend'.", 500)
        target = site / path
        if path and target.is_file() and site.resolve() in target.resolve().parents:
            # Files in /assets have a fingerprint in their name, so they can be cached for a long time.
            age = 365 * 24 * 3600 if path.startswith("assets/") else 3600
            return send_from_directory(site, path, max_age=age)
        # Any other address is a page inside the app (/groups, /seminars/3 ...): give it the app.
        resp = send_from_directory(site, "index.html", max_age=0)
        resp.headers["Cache-Control"] = "no-cache"
        return resp

    return app


def lan_address():
    """This computer's address on the home/office Wi-Fi (so a phone can open the site), or None."""
    import socket
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))  # no data is sent; this only picks the right network card
        ip = s.getsockname()[0]
        return None if ip.startswith("127.") else ip
    except OSError:
        return None
    finally:
        s.close()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "4000"))
    host = os.environ.get("HOST", "127.0.0.1")
    print("\n  Pamoja is running!   (press Ctrl+C to stop)\n")
    print(f"  On this computer:   http://localhost:{port}")
    if host in ("0.0.0.0", "::"):
        ip = lan_address()
        if ip:
            print(f"  On your phone:      http://{ip}:{port}     (phone must be on the same Wi-Fi)")
        else:
            print("  On your phone:      connect this computer to Wi-Fi, then restart")
    else:
        print("  (Only this computer can open it. To open it on a phone, start it with HOST=0.0.0.0)")
    print()
    create_app().run(host=host, port=port, debug=False, threaded=True)

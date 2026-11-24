"""Login tokens, who-is-asking helpers and simple rate limiting."""
import secrets
import threading
import time
from collections import defaultdict, deque
from functools import wraps
from pathlib import Path

from flask import g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

BASE = Path(__file__).resolve().parent
TOKEN_MAX_AGE = 30 * 24 * 3600  # 30 days


def error(message, status=400):
    return jsonify({"error": message}), status


def load_secret(configured):
    """Use JWT_SECRET from the environment if set, otherwise create one once and keep it in a file
    so people stay logged in when the server restarts."""
    if configured:
        return configured
    path = BASE / ".secret"
    if path.exists():
        return path.read_text().strip()
    secret = secrets.token_hex(32)
    path.write_text(secret)
    try:
        path.chmod(0o600)
    except OSError:
        pass
    return secret


class Tokens:
    def __init__(self):
        self.serializer = None

    def init(self, secret):
        self.serializer = URLSafeTimedSerializer(secret, salt="pamoja-login")

    def make(self, user_id):
        return self.serializer.dumps({"sub": user_id})

    def read(self, token):
        return self.serializer.loads(token, max_age=TOKEN_MAX_AGE)["sub"]


tokens = Tokens()


def identify_user():
    """Runs before every request: sets g.user_id (or None) from the Authorization header."""
    g.user_id = None
    g.token_problem = None
    header = request.headers.get("Authorization", "")
    if header.startswith("Bearer "):
        try:
            g.user_id = int(tokens.read(header[7:]))
        except SignatureExpired:
            g.token_problem = "expired"
        except (BadSignature, ValueError, TypeError, KeyError):
            g.token_problem = "invalid"


def auth_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        if g.user_id is None:
            if g.token_problem:
                return error("Your session has expired, please log in again", 401)
            return error("Please log in first", 401)
        return view(*args, **kwargs)
    return wrapper


def rate_limit(window_seconds, max_hits, message="Too many requests, slow down a little"):
    """Allow at most max_hits per window for each person (by address and account). Kept in memory."""
    hits = defaultdict(deque)
    lock = threading.Lock()

    def decorator(view):
        @wraps(view)
        def wrapper(*args, **kwargs):
            key = f"{request.remote_addr}:{g.get('user_id') or ''}"
            now = time.time()
            with lock:
                recent = hits[key]
                while recent and now - recent[0] > window_seconds:
                    recent.popleft()
                if len(recent) >= max_hits:
                    return error(message, 429)
                recent.append(now)
            return view(*args, **kwargs)
        return wrapper
    return decorator


def body():
    """The JSON body as a dictionary (empty if missing or invalid)."""
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}

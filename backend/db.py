"""Database: connection handling, schema, upgrades and starter data (SQLite, no extra install)."""
import sqlite3

from flask import current_app, g

SCHEMA = """
CREATE TABLE IF NOT EXISTS conditions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  country TEXT,
  condition_id TEXT REFERENCES conditions(id),
  bio TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  condition_id TEXT NOT NULL REFERENCES conditions(id),
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  country TEXT,
  kind TEXT NOT NULL DEFAULT 'support',
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS group_members (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, group_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_messages_group ON messages(group_id, id);

CREATE TABLE IF NOT EXISTS message_cheers (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, message_id)
);

CREATE TABLE IF NOT EXISTS videos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  condition_id TEXT REFERENCES conditions(id),
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS video_likes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  video_id INTEGER NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, video_id)
);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_a INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  initiator_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_a, user_b)
);

CREATE TABLE IF NOT EXISTS dm_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_dm_conv ON dm_messages(conversation_id, id);

CREATE TABLE IF NOT EXISTS dm_reads (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  last_read_id INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, conversation_id)
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  host_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  condition_id TEXT REFERENCES conditions(id),
  starts_at TEXT NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 60,
  join_url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS event_rsvps (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, event_id)
);

CREATE TABLE IF NOT EXISTS blocks (
  blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (blocker_id, blocked_id)
);
"""

CONDITIONS = [
    ("all", "All conditions", "users", "Open to everyone, whatever you live with"),
    ("diabetes", "Diabetes", "droplet", "Type 1, type 2 and gestational diabetes"),
    ("hypertension", "Hypertension", "heartbeat", "High blood pressure and related care"),
    ("sickle-cell", "Sickle cell disease", "blood", "Living with SCD, pain crises and treatment"),
    ("hiv", "HIV", "ribbon", "Treatment adherence and daily life"),
    ("epilepsy", "Epilepsy", "brain", "Seizure management and support"),
    ("asthma", "Asthma", "lungs", "Respiratory care and triggers"),
    ("kidney-disease", "Kidney disease", "kidney", "Chronic kidney disease and dialysis"),
    ("cancer", "Cancer", "shield", "Diagnosis, treatment and survivorship"),
    ("arthritis", "Arthritis", "bone", "Joint pain and mobility"),
    ("heart-disease", "Heart disease", "heart", "Cardiovascular conditions and recovery"),
    ("mental-health", "Depression & anxiety", "cloud", "Mental health alongside chronic illness"),
    ("autoimmune", "Lupus & autoimmune", "flame", "Autoimmune conditions and flare management"),
    ("copd", "COPD", "lungs", "Chronic obstructive pulmonary disease"),
    ("stroke", "Stroke recovery", "brain", "Life and rehabilitation after stroke"),
    ("chronic-pain", "Chronic pain", "flame", "Fibromyalgia, back pain and long-term pain"),
    ("sleep-apnea", "Sleep disorders", "cloud", "Sleep apnea, insomnia and rest"),
    ("other", "Other condition", "shield", "Something not listed here"),
]

CELEBRATION_ROOMS = [
    ("Small Wins Room", "Took your medicine on time? Walked a little further today? Every small win deserves a cheer here."),
    ("Milestones & Anniversaries", "One year strong, five years strong, a good check-up: share your milestone and let us celebrate you."),
    ("Gratitude Corner", "Who or what helped you today? Say thank you out loud and brighten someone else's day."),
    ("Good News Only", "Great test results, a day without pain, a happy surprise. Only good news in this room."),
]


def _connect(path):
    conn = sqlite3.connect(path, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.isolation_level = None  # autocommit: every statement is saved straight away
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def get_db():
    """One connection per request, closed automatically afterwards."""
    if "db" not in g:
        g.db = _connect(current_app.config["DB_FILE"])
    return g.db


def close_db(_exc=None):
    conn = g.pop("db", None)
    if conn is not None:
        conn.close()


def query(sql, args=()):
    """Return all rows as plain dictionaries."""
    return [dict(r) for r in get_db().execute(sql, args).fetchall()]


def one(sql, args=()):
    row = get_db().execute(sql, args).fetchone()
    return dict(row) if row else None


def run(sql, args=()):
    """Run a write statement and return the cursor (use .lastrowid / .rowcount)."""
    return get_db().execute(sql, args)


def init_db(path):
    """Create tables, upgrade older databases, and add the starter conditions and rooms."""
    conn = _connect(path)
    try:
        conn.execute("PRAGMA journal_mode = WAL")
        conn.executescript(SCHEMA)

        # Upgrades for databases created by earlier versions.
        cols = [r["name"] for r in conn.execute("PRAGMA table_info(groups)")]
        if "kind" not in cols:
            conn.execute("ALTER TABLE groups ADD COLUMN kind TEXT NOT NULL DEFAULT 'support'")
        row = conn.execute("SELECT sql FROM sqlite_master WHERE name = 'reports'").fetchone()
        if row and "CHECK" in (row["sql"] or "").upper():
            conn.executescript("""
                ALTER TABLE reports RENAME TO reports_old;
                CREATE TABLE reports (
                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                  reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                  target_type TEXT NOT NULL,
                  target_id INTEGER NOT NULL,
                  reason TEXT NOT NULL,
                  status TEXT NOT NULL DEFAULT 'open',
                  created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                INSERT INTO reports SELECT id, reporter_id, target_type, target_id, reason, status, created_at FROM reports_old;
                DROP TABLE reports_old;
            """)

        conn.execute("BEGIN")
        for c in CONDITIONS:
            conn.execute("INSERT OR IGNORE INTO conditions (id, name, icon, description) VALUES (?, ?, ?, ?)", c)
        for cid, name, _icon, _desc in CONDITIONS:
            if cid == "all":
                continue
            exists = conn.execute(
                "SELECT 1 FROM groups WHERE condition_id = ? AND country IS NULL AND kind = 'support'", (cid,)
            ).fetchone()
            if not exists:
                conn.execute(
                    "INSERT INTO groups (condition_id, name, description, country, kind) VALUES (?, ?, ?, NULL, 'support')",
                    (cid, f"{name} — worldwide", f"Open to everyone living with {name.lower()}, from anywhere."),
                )
        for name, description in CELEBRATION_ROOMS:
            exists = conn.execute("SELECT 1 FROM groups WHERE name = ? AND kind = 'celebration'", (name,)).fetchone()
            if not exists:
                conn.execute(
                    "INSERT INTO groups (condition_id, name, description, country, kind) VALUES ('all', ?, ?, NULL, 'celebration')",
                    (name, description),
                )
        conn.execute("COMMIT")
    finally:
        conn.close()

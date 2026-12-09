"""Quick self-test of the whole API. Run with:  python tests/smoke_test.py
Uses a throw-away database, so it never touches your real data."""
import io
import os
import sys
import tempfile
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))
from app import create_app  # noqa: E402

tmp = tempfile.mkdtemp()
app = create_app({
    "DB_FILE": os.path.join(tmp, "test.sqlite"),
    "UPLOAD_DIR": os.path.join(tmp, "uploads"),
    "SECRET": "test-secret",
    "MAX_VIDEO_MB": 1,
    "MAX_CONTENT_LENGTH": 3 * 1024 * 1024,
    "CORS_ORIGINS": ["https://pamoja-demo.netlify.app"],
})
c = app.test_client()
passed = 0


def check(name, condition, extra=""):
    global passed
    if not condition:
        print(f"FAIL  {name} {extra}")
        sys.exit(1)
    passed += 1
    print(f"PASS  {name}")


def call(method, path, token=None, **kw):
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    return getattr(c, method)(path, headers=headers, **kw)


def register(name, country="Uganda", cond="diabetes"):
    r = c.post("/api/auth/register", json={"username": name, "password": "password123", "country": country, "conditionId": cond})
    assert r.status_code == 201, r.get_json()
    d = r.get_json()
    return d["token"], d["user"]["id"]


# ---------- accounts ----------
t1, u1 = register("Sunrise92")
t2, u2 = register("Amara_N", "Kenya")
t3, u3 = register("Third_One", "Ghana")
check("register returns token and user", t1 and u1)
check("weak password rejected", c.post("/api/auth/register", json={"username": "abcd", "password": "x"}).status_code == 400)
check("bad nickname rejected", c.post("/api/auth/register", json={"username": "a b", "password": "password123"}).status_code == 400)
check("duplicate nickname rejected (case-insensitive)", c.post("/api/auth/register", json={"username": "sunrise92", "password": "password123"}).status_code == 409)
check("login works", c.post("/api/auth/login", json={"username": "Sunrise92", "password": "password123"}).status_code == 200)
check("wrong password rejected", c.post("/api/auth/login", json={"username": "Sunrise92", "password": "nope-nope"}).status_code == 401)
check("/me works with token", call("get", "/api/auth/me", t1).get_json()["user"]["username"] == "Sunrise92")
check("no token is 401", c.get("/api/auth/me").status_code == 401)
check("garbage token is 401", call("get", "/api/auth/me", "garbage").status_code == 401)
preflight = c.options("/api/conditions", headers={
    "Origin": "https://pamoja-demo.netlify.app",
    "Access-Control-Request-Method": "GET",
    "Access-Control-Request-Headers": "authorization",
})
check("configured frontend origin can make API requests", preflight.headers.get("Access-Control-Allow-Origin") == "https://pamoja-demo.netlify.app")
blocked_origin = c.get("/api/conditions", headers={"Origin": "https://untrusted.example"})
check("unconfigured frontend origin is not allowed", "Access-Control-Allow-Origin" not in blocked_origin.headers)

# ---------- groups ----------
groups = c.get("/api/groups").get_json()
check("17 support groups, none are celebration rooms", len(groups) == 17 and all(g["kind"] == "support" for g in groups))
rooms = c.get("/api/groups?kind=celebration").get_json()
check("4 celebration rooms", len(rooms) == 4)
diabetes = [g for g in groups if g["conditionId"] == "diabetes"][0]
check("signup auto-joined the condition group (3 members signed up with diabetes)", diabetes["memberCount"] == 3)
check("filter by condition", len(c.get("/api/groups?condition=hiv").get_json()) == 1)
check("worldwide filter", len(c.get("/api/groups?country=worldwide").get_json()) == 17)
check("search", len(c.get("/api/groups?q=asthma").get_json()) == 1)
check("joined flag for the member", [g for g in call("get", "/api/groups", t1).get_json() if g["id"] == diabetes["id"]][0]["joined"] is True)
r = call("post", "/api/groups", t1, json={"conditionId": "diabetes", "name": "Diabetes moms in Kampala", "country": "Uganda"})
check("create group", r.status_code == 201)
check("short group name rejected", call("post", "/api/groups", t1, json={"conditionId": "diabetes", "name": "ab"}).status_code == 400)
r = call("post", "/api/groups", t1, json={"kind": "celebration", "name": "Uganda Victory Room"})
check("create celebration room (no condition needed)", r.status_code == 201)
check("celebration rooms now 5", len(c.get("/api/groups?kind=celebration").get_json()) == 5)

# ---------- group chat + cheers ----------
gid = diabetes["id"]
check("post message", call("post", f"/api/groups/{gid}/messages", t1, json={"text": "Hello from Kampala"}).status_code == 201)
check("empty message rejected", call("post", f"/api/groups/{gid}/messages", t1, json={"text": "  "}).status_code == 400)
check("too long rejected", call("post", f"/api/groups/{gid}/messages", t1, json={"text": "x" * 1001}).status_code == 400)
other = [g for g in groups if g["conditionId"] == "hiv"][0]["id"]
check("cannot post to a group you did not join", call("post", f"/api/groups/{other}/messages", t1, json={"text": "hi"}).status_code == 403)
msgs = call("get", f"/api/groups/{gid}/messages", t2).get_json()
check("read messages", len(msgs) == 1 and msgs[0]["username"] == "Sunrise92" and msgs[0]["cheers"] == 0)
check("after= only returns newer", call("get", f"/api/groups/{gid}/messages?after={msgs[0]['id']}", t2).get_json() == [])
r = call("post", f"/api/messages/{msgs[0]['id']}/cheer", t2).get_json()
check("cheer", r == {"cheered": True, "cheers": 1})
check("cheered flag shows for the cheerer", call("get", f"/api/groups/{gid}/messages", t2).get_json()[0]["cheered"] is True)
check("un-cheer", call("post", f"/api/messages/{msgs[0]['id']}/cheer", t2).get_json() == {"cheered": False, "cheers": 0})
check("join + leave", call("post", f"/api/groups/{other}/join", t1).status_code == 200 and call("post", f"/api/groups/{other}/leave", t1).status_code == 200)

# ---------- block hides messages ----------
call("post", f"/api/groups/{gid}/join", t3)
call("post", f"/api/groups/{gid}/messages", t3, json={"text": "annoying message"})
check("Amara sees Third's message", len(call("get", f"/api/groups/{gid}/messages", t2).get_json()) == 2)
call("post", f"/api/blocks/{u3}", t2)
check("blocked person's messages are hidden", len(call("get", f"/api/groups/{gid}/messages", t2).get_json()) == 1)

# ---------- private messages ----------
conv = call("post", f"/api/dm/with/{u2}", t1).get_json()
cid = conv["id"]
check("start conversation", conv["status"] == "pending")
check("cannot message yourself", call("post", f"/api/dm/with/{u1}", t1).status_code == 400)
check("intro message allowed", call("post", f"/api/dm/{cid}/messages", t1, json={"text": "Hi Amara!"}).status_code == 201)
check("second message blocked until accepted", call("post", f"/api/dm/{cid}/messages", t1, json={"text": "are you there?"}).status_code == 403)
check("a stranger cannot read it", call("get", f"/api/dm/{cid}/messages", t3).status_code == 404)
check("a stranger cannot see the info", call("get", f"/api/dm/{cid}", t3).status_code == 404)
check("unread count for recipient", call("get", "/api/dm/unread", t2).get_json()["count"] == 1)
inbox = call("get", "/api/dm", t2).get_json()
check("inbox marks it as a request", inbox[0]["isRequest"] is True and inbox[0]["unread"] == 1)
info = call("get", f"/api/dm/{cid}", t1).get_json()
check("sender sees waiting state", info["waitingForOther"] is True)
check("sender cannot accept own request", call("post", f"/api/dm/{cid}/accept", t1).status_code == 404)
check("reply accepts the request", call("post", f"/api/dm/{cid}/messages", t2, json={"text": "Hello! Nice to meet you"}).status_code == 201)
check("conversation now accepted", call("get", f"/api/dm/{cid}", t2).get_json()["status"] == "accepted")
check("sender can chat after accept", call("post", f"/api/dm/{cid}/messages", t1, json={"text": "Great, thanks"}).status_code == 201)
call("get", f"/api/dm/{cid}/messages", t2)
check("reading clears unread", call("get", "/api/dm/unread", t2).get_json()["count"] == 0)
check("messages come back in order", [m["text"] for m in call("get", f"/api/dm/{cid}/messages", t1).get_json()] == ["Hi Amara!", "Hello! Nice to meet you", "Great, thanks"])
# decline and block
t4, u4 = register("Fourth_One", "Rwanda")
c14 = call("post", f"/api/dm/with/{u1}", t4).get_json()
call("post", f"/api/dm/{c14['id']}/messages", t4, json={"text": "hello"})
check("recipient declines with block", call("post", f"/api/dm/{c14['id']}/decline", t1, json={"block": True}).status_code == 200)
check("blocked person cannot start a chat again", call("post", f"/api/dm/with/{u1}", t4).status_code == 403)

# ---------- seminars ----------
future = (datetime.now(timezone.utc) + timedelta(days=3)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
past = (datetime.now(timezone.utc) - timedelta(days=3)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
check("past start rejected", call("post", "/api/events", t1, json={"title": "Old seminar", "startsAt": past}).status_code == 400)
check("http link rejected", call("post", "/api/events", t1, json={"title": "Bad link seminar", "startsAt": future, "joinUrl": "http://x.com"}).status_code == 400)
check("short title rejected", call("post", "/api/events", t1, json={"title": "Hi", "startsAt": future}).status_code == 400)
r = call("post", "/api/events", t1, json={"title": "Living well with diabetes", "description": "Nurse-led", "conditionId": "diabetes", "startsAt": future, "durationMin": 60})
check("create seminar", r.status_code == 201)
eid = r.get_json()["id"]
anon = c.get("/api/events").get_json()
check("anyone can list upcoming seminars, link hidden", len(anon) == 1 and anon[0]["joinUrl"] is None and anon[0]["attendeeCount"] == 1)
host = call("get", f"/api/events/{eid}", t1).get_json()
check("host sees a Jitsi link", host["joinUrl"].startswith("https://meet.jit.si/Pamoja-") and host["isHost"] and host["going"])
check("outsider cannot see link", call("get", f"/api/events/{eid}", t3).get_json()["joinUrl"] is None)
check("RSVP", call("post", f"/api/events/{eid}/rsvp", t2).get_json() == {"going": True, "attendeeCount": 2})
check("attendee sees link", call("get", f"/api/events/{eid}", t2).get_json()["joinUrl"].startswith("https://meet.jit.si/"))
check("cancel RSVP", call("post", f"/api/events/{eid}/rsvp", t2).get_json()["going"] is False)
own = call("post", "/api/events", t1, json={"title": "Own link seminar", "startsAt": future, "joinUrl": "https://zoom.us/j/12345"}).get_json()["id"]
check("host's own https link is kept", call("get", f"/api/events/{own}", t1).get_json()["joinUrl"] == "https://zoom.us/j/12345")
check("past tab is empty", c.get("/api/events?when=past").get_json() == [])
check("only the host can delete", call("delete", f"/api/events/{own}", t2).status_code == 404 and call("delete", f"/api/events/{own}", t1).status_code == 200)
check("event on a time without Z works", call("post", "/api/events", t1, json={"title": "No zone given", "startsAt": future[:-5]}).status_code == 201)

# ---------- videos ----------
mp4 = b"\x00\x00\x00\x18ftypisom\x00\x00\x02\x00isomiso2" + b"\x00" * 2000
webm = b"\x1a\x45\xdf\xa3" + b"\x00" * 2000


def upload(token, data, name, mime, title="Living well with diabetes", extra=None):
    form = {"title": title, "description": "my story", "conditionId": "diabetes", "video": (io.BytesIO(data), name, mime)}
    form.update(extra or {})
    return call("post", "/api/videos", token, data=form, content_type="multipart/form-data")


r = upload(t1, mp4, "story.mp4", "video/mp4")
check("upload mp4", r.status_code == 201)
vid = r.get_json()["id"]
check("upload webm", upload(t1, webm, "a.webm", "video/webm", "Second video").status_code == 201)
check("wrong file type rejected", upload(t1, b"hello", "x.txt", "text/plain").status_code == 400)
check("fake video (document renamed .mp4) rejected", upload(t1, b"this is not a video at all, just text", "x.mp4", "video/mp4").status_code == 400)
check("short title rejected", upload(t1, mp4, "s.mp4", "video/mp4", "ab").status_code == 400)
check("too large rejected", upload(t1, mp4 + b"\x00" * (2 * 1024 * 1024), "big.mp4", "video/mp4").status_code in (400, 413))
check("upload needs login", upload(None, mp4, "s.mp4", "video/mp4").status_code == 401)
vids = c.get("/api/videos").get_json()
check("list videos with url and no internal filename", len(vids) == 2 and vids[0]["url"].startswith("/uploads/") and "filename" not in vids[0])
check("video detail page data", c.get(f"/api/videos/{vid}").get_json()["title"] == "Living well with diabetes")
check("video file is served with Range support", c.get(c.get(f"/api/videos/{vid}").get_json()["url"], headers={"Range": "bytes=0-99"}).status_code == 206)
check("served with nosniff", c.get(c.get(f"/api/videos/{vid}").get_json()["url"]).headers["X-Content-Type-Options"] == "nosniff")
check("like", call("post", f"/api/videos/{vid}/like", t2).get_json() == {"liked": True, "likes": 1})
check("search videos", len(c.get("/api/videos?q=second").get_json()) == 1)
check("only owner can delete", call("delete", f"/api/videos/{vid}", t2).status_code == 404 and call("delete", f"/api/videos/{vid}", t1).status_code == 200)
check("path traversal blocked", c.get("/uploads/../app.py").status_code in (301, 308, 400, 404))

# ---------- profile, reports, stats ----------
r = call("put", "/api/me", t1, json={"bio": "Mum of two", "country": "Uganda", "conditionId": "diabetes"})
check("update profile", r.get_json()["user"]["bio"] == "Mum of two")
check("view a profile", call("get", f"/api/users/{u1}", t2).get_json()["bio"] == "Mum of two")
check("profile needs login", c.get(f"/api/users/{u1}").status_code == 401)
check("report a message", call("post", "/api/reports", t2, json={"targetType": "message", "targetId": 1, "reason": "spam"}).status_code == 201)
check("report an event", call("post", "/api/reports", t2, json={"targetType": "event", "targetId": eid, "reason": "testing"}).status_code == 201)
check("bad report rejected", call("post", "/api/reports", t2, json={"targetType": "nonsense", "targetId": 1, "reason": "x"}).status_code == 400)
s = c.get("/api/stats").get_json()
check("stats", s["members"] == 4 and s["groups"] == 18 and s["videos"] == 1 and s["seminars"] == 2 and s["countries"] >= 3, str(s))

# ---------- website files ----------
check("API 404 is JSON", c.get("/api/nope").get_json() == {"error": "Not found"})
html = c.get("/groups/3")
check("app pages return the website", html.status_code == 200 and b'<div id="root">' in html.data)
check("website assets are served", c.get("/images/community.jpg").status_code == 200)

print(f"\nAll {passed} checks passed.")

# Pamoja — together we bloom (Python edition)

A worldwide peer-support website for people living with chronic conditions.
("Pamoja" means "together" in Swahili.) Support groups, private one-to-one chat with a
message-request step, celebration rooms with confetti, online seminars, awareness videos,
a 3D animated globe, and lots of encouragement. Free, private, no payments.

**You only need Python to run it. No Node.js needed.** The website is already built (in `site/`)
and the server is Flask (the only thing to install is Flask itself).

---

## How to run it

### 1. Install Python (one time)
Download Python 3.9 or newer from https://www.python.org/downloads/ and install it.
**On Windows, tick "Add python.exe to PATH" on the first install screen.**

### 2. Start Pamoja

**Windows:** double-click **`start.bat`**.

**Mac / Linux:** open a terminal in this folder and run `bash start.sh`.

The first time it takes a minute (it installs Flask). When you see
"Pamoja is running!", open **http://localhost:4000** in your browser. Done.

Stop it with `Ctrl + C` in the window.

### Or by hand (any system)
```bash
python -m venv venv
# Windows:      venv\Scripts\activate
# Mac / Linux:  source venv/bin/activate
pip install -r requirements.txt
python backend/app.py
```

### Try it with two people
Open a second browser (or a private window) and sign up as a second person. Then you can
send private messages, cheer in the celebration rooms, and RSVP to each other's seminars.

### Open it on your phone
Pamoja is designed for phones first: a bottom tab bar (Groups, Celebrate, Seminars, Videos, Messages),
full-screen chats with the message box always in view, big finger-friendly buttons, forms that slide up
from the bottom, and it works with the phone held sideways.

1. Make sure the phone is on the **same Wi-Fi** as the computer running Pamoja.
2. Start Pamoja. The window prints a line like `On your phone:  http://192.168.1.23:4000`.
3. Type that address into the phone's browser.

If it does not open:
- Windows may ask "Allow access?" the first time. Choose **Allow** for private networks.
- Some campus, hotel and guest Wi-Fi networks stop devices from talking to each other. Try your phone's hotspot
  (connect the computer to it) or a home network.
- Only start it with `HOST=0.0.0.0` (the start scripts do this) on a network you trust. To keep it to this
  computer only, set `HOST=127.0.0.1` before starting.

To let *anyone* use it on their phone, put it online (see "Putting it online" below). Once it is online with
HTTPS, people can also choose **Add to Home Screen** in their browser menu to get a Pamoja app icon.

### Check that everything works
```bash
python tests/smoke_test.py
```
Runs 88 automatic checks against a throw-away database.

---

## What people can do

| Feature | Where | Notes |
| --- | --- | --- |
| Support groups | `/groups` | 17 conditions, one worldwide group each. Anyone can start a country or language group. |
| One-to-one chat | `/messages` | Press **Message** on anyone in a group. The first message is a *request*; they can accept, decline, or decline and block. Until accepted, only one intro message can be sent. |
| Celebration rooms | `/celebrate` | 4 happy rooms. Confetti when you post a win, **Cheer** on every message. Anyone can open more. |
| Online seminars | `/seminars` | Anyone can host. Times shown in each visitor's own time zone. RSVP, add to calendar, share on WhatsApp. The meeting link is shown only to the host and people who RSVP; the Join button unlocks 15 minutes before the start. |
| Awareness videos | `/videos` | MP4 / WebM / MOV up to 100 MB. Every video has its own shareable page. |
| Profiles | `/profile`, `/u/:id` | Optional bio, country and condition, visible only to logged-in members. |
| Safety | everywhere | Report messages, videos, seminars and people. Block people. Rate limits. Uploaded files are checked to be real videos. |

### Seminar video calls
When a host leaves the meeting link empty, a free **Jitsi Meet** room (`meet.jit.si`) with an
unguessable name is created. On the free public server the first person in may be asked to log in
(Google, GitHub or Facebook) to be the moderator, so the host should join first. For big seminars,
hosts can paste a Zoom, Google Meet or Teams link instead.

---

## Where things are

```
start.bat / start.sh     one-click start
requirements.txt         just Flask
backend/                 the Python server
  app.py                 starts everything and serves the website
  db.py                  tables, upgrades, starter conditions and rooms
  security.py            login tokens, rate limits
  routes_*.py            accounts, groups, dm, events, videos, profiles/safety
  data.sqlite            your database (created on first run)
  uploads/               uploaded videos (created on first run)
site/                    the built website (ready to serve), including the home-screen app icons and manifest.json
client/                  the website's source code (only needed if you want to change how it looks)
tests/smoke_test.py      automatic self-test
```

## Change the name, colours or words (needs Node.js, only for this)
The look of the site is React code in `client/`. The name shown under the app icon on a phone's home screen is in
`client/public/manifest.json`. To change the site:
```bash
cd client
npm install
# edit files in client/src (name: brand.js, colours: styles.css, words: lib/encouragement.js)
npm run build
```
then copy everything inside `client/dist/` over the `site/` folder. You can preview live while
editing with `npm run dev` (open http://localhost:5173, keep the Python server running too).
`npm install` here only downloads the website tools (React, Vite, three.js), nothing that needs compiling.

Conditions can be changed in the `CONDITIONS` list in `backend/db.py` (new ones appear on the next start).
The photo on the home page is `site/images/community.jpg` (and `client/public/images/community.jpg`).

## Reviewing reports (moderation)
There is no admin screen yet. Open the database with any SQLite viewer (for example
"DB Browser for SQLite", free) and look at the `reports` table, or run:
```bash
python -c "import sqlite3; [print(dict(r)) for r in sqlite3.connect('backend/data.sqlite', timeout=5).execute('select * from reports where status=\"open\"')]"
```
`target_type` is `message`, `video`, `event` or `user`. Check it regularly once real people join.

## Settings (all optional, set as environment variables)
| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | 4000 | Port to use |
| `HOST` | 127.0.0.1 (the start scripts use 0.0.0.0) | `0.0.0.0` lets phones on your Wi-Fi open it |
| `JWT_SECRET` | created in `backend/.secret` | **Set your own in production** |
| `DB_FILE` | `backend/data.sqlite` | Database location |
| `UPLOAD_DIR` | `backend/uploads` | Where videos are stored |
| `MAX_VIDEO_MB` | 100 | Upload limit in MB (also change `MAX_MB` in `client/src/pages/Videos.jsx` and rebuild) |
| `BRAND_SLUG` | Pamoja | Prefix of seminar room names |

## Putting it online for real users
The built-in server is for your own computer. For real visitors use a production server:
```bash
pip install waitress
cd backend
waitress-serve --port=4000 --call app:create_app
```
- Host it on a service that runs Python (Render, Railway, PythonAnywhere or a VPS) and keep
  `backend/data.sqlite` and `backend/uploads/` on a **persistent disk**, or data is lost on redeploy.
- Use HTTPS (your host usually provides it) and set `JWT_SECRET`.
- If you outgrow one server: move uploads to cloud storage (S3, Cloudflare R2) and the database to PostgreSQL.

### Netlify frontend + separate backend
Netlify serves the static website, but it does not run this Flask API or preserve its SQLite database. Deploy
the Flask backend to a Python host with persistent storage, then configure these environment variables:

- In Netlify, set `VITE_API_URL` to the backend's HTTPS origin (for example, `https://your-api.example.com`),
  then trigger a new deploy. This is a build-time setting.
- On the backend host, set `CORS_ORIGINS` to the exact Netlify site origin (for example,
  `https://your-site.netlify.app`). For a Netlify custom domain, include that origin too; separate multiple
  origins with commas.
- Keep `DB_FILE` and `UPLOAD_DIR` on persistent storage and set a stable `JWT_SECRET`. Without persistent
  storage, accounts, groups, messages, seminars and uploaded videos can disappear when the backend restarts
  or redeploys.

Use the backend's URL without a trailing slash for `VITE_API_URL`. Rebuild/redeploy the frontend after changing
it. Do not put database credentials or `JWT_SECRET` in Netlify's frontend variables.

## If something goes wrong
- **"python is not recognised":** reinstall Python and tick "Add python.exe to PATH", then reopen the window.
  On Windows you can also try `py` instead of `python`.
- **Windows opens the Microsoft Store when you type `python`:** install from python.org instead, or turn off the
  "App execution aliases" for Python in Windows settings.
- **"Port 4000 already in use":** run with another port, e.g. `set PORT=4100` (Windows) or `PORT=4100 python backend/app.py` (Mac/Linux).
- **Blank page:** make sure the `site/` folder is next to `backend/`.

## Known limits (honest list)
- No password reset (no email is collected). Add optional email later if you want one.
- Chat refreshes every 3 seconds (not websockets). Fine for hundreds of users.
- Private messages are protected by login but not end-to-end encrypted.
- Shared links show the same preview everywhere (single-page site); per-page previews on WhatsApp/Facebook would need server rendering.
- No admin dashboard, no automatic video scanning or transcoding, no seminar email reminders.
- Rate limits live in memory and reset when the server restarts.
- This edition replaces the earlier Node.js edition. Accounts from that edition can't be moved over (password formats differ).

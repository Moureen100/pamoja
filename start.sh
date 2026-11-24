#!/usr/bin/env bash
# Mac / Linux: run this file to start Pamoja.  ->  bash start.sh
set -e
cd "$(dirname "$0")"
if [ ! -d venv ]; then
  echo "Setting up (first time only, needs internet)..."
  python3 -m venv venv
fi
./venv/bin/python -m pip install --quiet -r requirements.txt
# HOST=0.0.0.0 lets phones on the same Wi-Fi open the site. Use HOST=127.0.0.1 to keep it to this computer only.
export HOST="${HOST:-0.0.0.0}"
./venv/bin/python backend/app.py

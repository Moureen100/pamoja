@echo off
rem Windows: double-click this file to start Pamoja.
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (set PYCMD=py -3) else (set PYCMD=python)

if not exist venv\Scripts\python.exe (
  echo Setting up - first time only, needs internet...
  %PYCMD% -m venv venv || goto fail
)
venv\Scripts\python.exe -m pip install --quiet -r requirements.txt || goto fail
rem HOST=0.0.0.0 lets phones on the same Wi-Fi open the site. Change it to 127.0.0.1 to keep it to this computer only.
if not defined HOST set HOST=0.0.0.0
venv\Scripts\python.exe backend\app.py
goto done

:fail
echo.
echo Something went wrong. Is Python installed?
echo Get it from https://www.python.org/downloads/ and tick "Add python.exe to PATH" during install.

:done
pause

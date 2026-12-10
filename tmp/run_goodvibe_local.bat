@echo off
start "goodvibe-backend" /min cmd.exe /c "cd /d D:\goodvibe\resumegap\backend && D:\goodvibe\resumegap\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000"
start "goodvibe-frontend" /min cmd.exe /c "cd /d D:\goodvibe\resumegap\frontend && npm run dev -- --host 127.0.0.1 --port 5173 --strictPort"
timeout /t 6 /nobreak >nul
start "" "http://localhost:5173/"
del "%~f0"

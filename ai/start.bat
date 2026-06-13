@echo off
echo Launching AI Business Analysis app...
start "AI Backend"  cmd /k "%~dp0start-backend.bat"
timeout /t 3 /nobreak >nul
start "AI Frontend" cmd /k "%~dp0start-frontend.bat"
echo.
echo Backend  -> http://localhost:5000
echo Frontend -> http://localhost:5173

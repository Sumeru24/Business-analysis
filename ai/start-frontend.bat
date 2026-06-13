@echo off
echo ============================================
echo  AI Business Analysis - Frontend
echo ============================================
cd /d "%~dp0frontend"

if not exist "node_modules" (
    echo Installing npm packages...
    npm install
)

echo.
echo Starting Vite on http://localhost:5173
npm run dev

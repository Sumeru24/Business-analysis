@echo off
echo ============================================
echo  AI Business Analysis - Backend
echo ============================================
cd /d "%~dp0backend"

if not exist ".venv" (
    echo Creating virtual environment...
    python -m venv .venv
)

call .venv\Scripts\activate.bat
echo Installing requirements...
pip install -q -r requirements.txt

echo.
echo Starting Flask on http://localhost:5000
python app.py

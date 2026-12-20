@echo off
REM Double-click to start HIND ENGLISH AI on Windows (first run installs everything).
cd /d "%~dp0"
if not exist venv (
  echo Creating virtual environment...
  python -m venv venv || (echo Python was not found. Install Python 3.10+ from python.org and tick "Add python.exe to PATH". & pause & exit /b 1)
  call venv\Scripts\activate
  pip install -r requirements.txt
) else (
  call venv\Scripts\activate
)
start "" cmd /c "timeout /t 3 >nul & start http://127.0.0.1:5000"
python run.py
pause

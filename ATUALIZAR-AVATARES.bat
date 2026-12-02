@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel% equ 0 (
    py -3 update_avatars.py
) else (
    python update_avatars.py
)
if errorlevel 1 (
    echo Avatar update failed. Check the message above and your internet connection.
) else (
    start "" "%~dp0index.html"
)
pause

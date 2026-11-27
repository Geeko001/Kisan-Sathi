@echo off
REM Kisan Sathi - one-command demo (no Docker). Windows.
REM Bypasses per-user PowerShell execution policy for this script only.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run.ps1"

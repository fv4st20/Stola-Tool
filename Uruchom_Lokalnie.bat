@echo off
chcp 65001 >nul
title StolarzCAD 3D — Serwer lokalny
cd /d "%~dp0"
echo Uruchamianie StolarzCAD 3D w przegladarce...
call npx vite --open
pause

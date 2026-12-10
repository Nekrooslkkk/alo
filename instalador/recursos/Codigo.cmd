@echo off
chcp 65001 >nul
title Código de invitación de Aló!
"%~dp0AloServidor.exe" -sin-pausa -ver-codigo
echo.
set /p R=¿Quieres un código nuevo? El viejo deja de servir (s/N): 
if /i "%R%"=="s" "%~dp0AloServidor.exe" -sin-pausa -nueva-invitacion
echo.
pause

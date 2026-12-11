@echo off
chcp 65001 >nul
title Abrir Aló! a tus amigos
echo ============================================================
echo   ABRIR ALÓ! A TUS AMIGOS (desde cualquier lado, no solo tu WiFi)
echo ============================================================
echo  Usa Tailscale Funnel: gratis, con https y sin tocar el router.
echo  Tus amigos NO tienen que instalar Tailscale: solo Aló!.
echo.
set "TS="
where tailscale >nul 2>nul && set "TS=tailscale"
if not defined TS if exist "%ProgramFiles%\Tailscale\tailscale.exe" set "TS=%ProgramFiles%\Tailscale\tailscale.exe"
if not defined TS (
  echo  1. Primero instala Tailscale en este PC y entra con tu cuenta
  echo     de Google, Microsoft o GitHub. Se abre la página de descarga.
  echo  2. Después vuelve a abrir este acceso: Inicio ^> Aló! ^> Abrir Aló! a tus amigos.
  start "" "https://tailscale.com/download/windows"
  echo.
  pause
  exit /b
)
"%TS%" funnel --bg 8008
echo.
echo  - Si arriba sale un enlace "To enable ... visit", ábrelo, toca "Enable"
echo    y vuelve a abrir este acceso.
echo  - Si sale una dirección https://algo.ts.net, ¡listo! Esa es la de tus amigos.
echo    También aparece en Aló! ^> Cuentas conectadas ^> Invita a tus amigos (en 2 minutos).
echo  - Para cerrarlo: abre una ventana de comandos y escribe   tailscale funnel reset
echo.
pause

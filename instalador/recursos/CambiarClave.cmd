@echo off
chcp 65001 >nul
title Cambiar una contraseña de Aló!
echo Cambiar la contraseña de una cuenta del servidor de Aló!
echo.
set /p U=Usuario (por ejemplo vicente): 
set /p C=Contraseña nueva (6 caracteres o más): 
"%~dp0AloServidor.exe" -sin-pausa -cambiar-clave "%U%:%C%"
echo.
pause

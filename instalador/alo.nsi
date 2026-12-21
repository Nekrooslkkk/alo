; ALÓ! · instalador/alo.nsi — el instalador "de la época" (asistente clásico de NSIS, como los de XP y 7).
; Lo arma scripts/instalador.sh:  makensis -INPUTCHARSET UTF8 -DVERSION=0.5.0 instalador/alo.nsi
; Páginas: bienvenida · términos · componentes · carpeta · avisos (Cuidandroga y Futbolini) · instalación · fin.
; Honesto: los avisos son solo enlaces a otras páginas del autor. No se instala nada extra.

Unicode True
!include "MUI2.nsh"
!include "nsDialogs.nsh"
!include "LogicLib.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"

!ifndef VERSION
  !define VERSION "0.5.0"
!endif
!define CUIDANDROGA "https://nekrooslkkk.github.io/Cuidandroga-FORO/"
!define FUTBOLINI "https://nekrooslkkk.github.io/Futbolini/"
!define WEB_ALO "https://nekrooslkkk.github.io/alo/"
!define DESINSTALAR "Software\Microsoft\Windows\CurrentVersion\Uninstall\Alo"
!define REGLA_FIREWALL "Servidor de Alo"

Name "Aló!"
Caption "Instalar Aló! ${VERSION}"
OutFile "..\descargas\Alo-Instalador.exe"
InstallDir "$PROGRAMFILES64\Alo"
InstallDirRegKey HKLM "Software\Alo" "Ruta"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
BrandingText "Aló! ${VERSION} · Nekrodeinas"
ShowInstDetails show
ShowUninstDetails show

VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=0 "ProductName" "Aló!"
VIAddVersionKey /LANG=0 "FileDescription" "Instalador de Aló!"
VIAddVersionKey /LANG=0 "CompanyName" "Nekrodeinas"
VIAddVersionKey /LANG=0 "LegalCopyright" "Aló! · Nekrodeinas · 2026"
VIAddVersionKey /LANG=0 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=0 "ProductVersion" "${VERSION}"

; ---------- apariencia ----------
!define MUI_ICON "recursos\alo.ico"
!define MUI_UNICON "recursos\alo.ico"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "recursos\cabecera.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "recursos\cabecera.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP "recursos\costado.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "recursos\costado.bmp"
!define MUI_ABORTWARNING
!define MUI_ABORTWARNING_TEXT "¿Seguro que quieres dejar de instalar Aló!?"
!define MUI_COMPONENTSPAGE_SMALLDESC

; ---------- páginas ----------
!define MUI_WELCOMEPAGE_TITLE "Bienvenido a Aló! ${VERSION}"
!define MUI_WELCOMEPAGE_TEXT "Este asistente instalará Aló! en tu PC.$\r$\n$\r$\nAló! junta tus chats en un solo lugar, con el vidrio de Windows 7 y el alma de Messenger: zumbidos, estados y «Fulano dice:».$\r$\n$\r$\nSi quieres, también instala el Servidor de Aló!: así este PC es el servidor de tu red y tu celu se conecta a él.$\r$\n$\r$\nCierra Aló! si lo tienes abierto y haz clic en Siguiente."
!insertmacro MUI_PAGE_WELCOME
!define MUI_LICENSEPAGE_TEXT_TOP "Son cortos. Léelos (en serio: dicen qué se instala y qué no)."
!insertmacro MUI_PAGE_LICENSE "recursos\licencia.txt"
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_DIRECTORY
Page custom PaginaAvisos
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "¡Aló! quedó instalado!"
!define MUI_FINISHPAGE_TEXT "Aló! ${VERSION} está listo en tu PC.$\r$\n$\r$\nSi instalaste el servidor, en el menú Inicio, carpeta Aló!, está «Cómo conectar el celu», paso a paso."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Alo.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir Aló! ahora"
!define MUI_FINISHPAGE_SHOWREADME ""
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Visitar Futbolini (conduce un club chileno)"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION AbrirFutbolini
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
!define MUI_FINISHPAGE_LINK "Pasa por Cuidandroga, el foro"
!define MUI_FINISHPAGE_LINK_LOCATION "${CUIDANDROGA}"
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "Spanish"

; ---------- tipos de instalación ----------
InstType "Completa (Aló! y el servidor)"
InstType "Solo Aló!"

; ---------- secciones ----------
Section "Aló!" SecApp
  SectionIn RO 1 2
  SetShellVarContext all
  SetOutPath "$INSTDIR"
  nsExec::ExecToLog 'taskkill /f /im Alo.exe'
  File "..\dist\Alo.exe"
  File "recursos\alo.ico"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateDirectory "$SMPROGRAMS\Aló!"
  CreateShortCut "$SMPROGRAMS\Aló!\Aló!.lnk" "$INSTDIR\Alo.exe" "" "$INSTDIR\Alo.exe" 0
  CreateShortCut "$SMPROGRAMS\Aló!\Desinstalar Aló!.lnk" "$INSTDIR\Desinstalar.exe"
  WriteRegStr HKLM "Software\Alo" "Ruta" "$INSTDIR"
  WriteRegStr HKLM "Software\Alo" "Version" "${VERSION}"
  WriteRegStr HKLM "${DESINSTALAR}" "DisplayName" "Aló!"
  WriteRegStr HKLM "${DESINSTALAR}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${DESINSTALAR}" "Publisher" "Nekrodeinas"
  WriteRegStr HKLM "${DESINSTALAR}" "DisplayIcon" "$INSTDIR\Alo.exe"
  WriteRegStr HKLM "${DESINSTALAR}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegStr HKLM "${DESINSTALAR}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${DESINSTALAR}" "URLInfoAbout" "${WEB_ALO}"
  WriteRegDWORD HKLM "${DESINSTALAR}" "NoModify" 1
  WriteRegDWORD HKLM "${DESINSTALAR}" "NoRepair" 1
SectionEnd

Section "Acceso directo en el escritorio" SecEscritorio
  SectionIn 1 2
  SetShellVarContext all
  CreateShortCut "$DESKTOP\Aló!.lnk" "$INSTDIR\Alo.exe" "" "$INSTDIR\Alo.exe" 0
SectionEnd

SectionGroup /e "Servidor de Aló! (este PC como servidor)" GrpServidor
  Section "Servidor de Aló!" SecServidor
    SectionIn 1
    SetShellVarContext all
    SetOutPath "$INSTDIR"
    nsExec::ExecToLog 'taskkill /f /im AloServidor.exe'
    File "..\dist\AloServidor.exe"
    File "recursos\conectar-celu.html"
    File "recursos\CambiarClave.cmd"
    File "recursos\Codigo.cmd"
    File "recursos\AbrirAAmigos.cmd"
    ; el servidor no tiene acceso propio: lo enciende Aló! (una sola app, sin ventanas aparte)
    Delete "$SMPROGRAMS\Aló!\Servidor de Aló!.lnk"
    CreateShortCut "$SMPROGRAMS\Aló!\Cómo conectar el celu.lnk" "$INSTDIR\conectar-celu.html"
    CreateShortCut "$SMPROGRAMS\Aló!\Cambiar una contraseña.lnk" "$INSTDIR\CambiarClave.cmd" "" "$INSTDIR\alo.ico"
    CreateShortCut "$SMPROGRAMS\Aló!\Código de invitación.lnk" "$INSTDIR\Codigo.cmd" "" "$INSTDIR\alo.ico"
    CreateShortCut "$SMPROGRAMS\Aló!\Abrir Aló! a tus amigos.lnk" "$INSTDIR\AbrirAAmigos.cmd" "" "$INSTDIR\alo.ico"
    ; el Firewall deja que el celu se conecte (solo en redes privadas: la casa, no el café)
    DetailPrint "Permitiendo el servidor en el Firewall de Windows (redes privadas)…"
    nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="${REGLA_FIREWALL}"'
    nsExec::ExecToLog 'netsh advfirewall firewall add rule name="${REGLA_FIREWALL}" dir=in action=allow program="$INSTDIR\AloServidor.exe" enable=yes profile=private,domain'
    ; por puerto también: el servidor se actualiza solo y la versión nueva corre desde otra carpeta
    nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="${REGLA_FIREWALL} (puerto 8008)"'
    nsExec::ExecToLog 'netsh advfirewall firewall add rule name="${REGLA_FIREWALL} (puerto 8008)" dir=in action=allow protocol=TCP localport=8008 enable=yes profile=private,domain'
    ; 0.7.7: Windows marca casi todos los WiFi como «red pública». En cualquier red, pero SOLO los equipos del mismo WiFi
    nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="Alo en el WiFi de la casa"'
    nsExec::ExecToLog 'netsh advfirewall firewall add rule name="Alo en el WiFi de la casa" dir=in action=allow protocol=TCP localport=8008 profile=any remoteip=localsubnet'
  SectionEnd
  Section "Encender el servidor al iniciar Windows" SecInicio
    SectionIn 1
    SetShellVarContext current
    Delete "$SMSTARTUP\Servidor de Aló!.lnk"
    ; Aló! parte en la bandeja y enciende el servidor escondido (sin ventana negra)
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Alo" '"$INSTDIR\Alo.exe" --bandeja'
    SetShellVarContext all
  SectionEnd
SectionGroupEnd

; al final (así, si WebView2 tarda en bajar, todo lo demás ya quedó instalado)
Section "-Terminar"
  SetRegView 64
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKLM "${DESINSTALAR}" "EstimatedSize" "$0"
  Call RevisarWebView2
SectionEnd

!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
  !insertmacro MUI_DESCRIPTION_TEXT ${SecApp} "La app Aló! para Windows (ventana propia, con el motor de Edge que ya trae Windows)."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecEscritorio} "Un ícono de Aló! en el escritorio."
  !insertmacro MUI_DESCRIPTION_TEXT ${GrpServidor} "Este PC pasa a ser el servidor de tu red de Aló!: guarda las cuentas y los chats, y tu celu se conecta a él."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecServidor} "El servidor, su guía «Cómo conectar el celu» y el permiso del Firewall para redes privadas."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecInicio} "El servidor se enciende solo (minimizado) cada vez que entras a Windows."
!insertmacro MUI_FUNCTION_DESCRIPTION_END

; ---------- funciones ----------
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Aló! necesita Windows de 64 bits."
    Abort
  ${EndIf}
  SetRegView 64
  InitPluginsDir
  File "/oname=$PLUGINSDIR\aviso-cuidandroga.bmp" "recursos\aviso-cuidandroga.bmp"
  File "/oname=$PLUGINSDIR\aviso-futbolini.bmp" "recursos\aviso-futbolini.bmp"
FunctionEnd

; los avisos "de la época": dos imágenes que llevan a las otras páginas del autor
Var Avisos
Var Img1
Var Img2
Var Bmp1
Var Bmp2
Function PaginaAvisos
  !insertmacro MUI_HEADER_TEXT "Mientras tanto…" "Conoce otros proyectos de Nekrodeinas (no se instala nada extra)"
  nsDialogs::Create 1018
  Pop $Avisos
  ${If} $Avisos == error
    Abort
  ${EndIf}
  ${NSD_CreateLabel} 0 0 100% 18u "Haz clic en una imagen para abrirla en tu navegador. Aló! se instala igual, toques o no. Cuando quieras, dale a Instalar."
  Pop $0
  ${NSD_CreateBitmap} 0 22u 144u 112u ""
  Pop $Img1
  ${NSD_SetImage} $Img1 "$PLUGINSDIR\aviso-cuidandroga.bmp" $Bmp1
  ${NSD_OnClick} $Img1 AbrirCuidandroga
  ${NSD_CreateBitmap} 154u 22u 144u 112u ""
  Pop $Img2
  ${NSD_SetImage} $Img2 "$PLUGINSDIR\aviso-futbolini.bmp" $Bmp2
  ${NSD_OnClick} $Img2 AbrirFutbolini
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:&Instalar"
  nsDialogs::Show
  ${NSD_FreeImage} $Bmp1
  ${NSD_FreeImage} $Bmp2
FunctionEnd

Function AbrirCuidandroga
  ExecShell "open" "${CUIDANDROGA}"
FunctionEnd

Function AbrirFutbolini
  ExecShell "open" "${FUTBOLINI}"
FunctionEnd

; Aló! necesita WebView2 (viene con Windows 11 y con las actualizaciones de Windows 10). Si falta, se instala.
Function RevisarWebView2
  ReadRegStr $0 HKLM "SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    ReadRegStr $0 HKCU "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${EndIf}
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    DetailPrint "Instalando Microsoft Edge WebView2 (Aló! lo necesita para su ventana)…"
    File "/oname=$PLUGINSDIR\MicrosoftEdgeWebview2Setup.exe" "recursos\MicrosoftEdgeWebview2Setup.exe"
    ExecWait '"$PLUGINSDIR\MicrosoftEdgeWebview2Setup.exe" /silent /install' $1
    DetailPrint "WebView2 terminó (código $1)."
  ${Else}
    DetailPrint "WebView2 ya está en este PC (versión $0)."
  ${EndIf}
FunctionEnd

; ---------- desinstalar ----------
Section "Uninstall"
  SetRegView 64
  nsExec::ExecToLog 'taskkill /f /im Alo.exe'
  nsExec::ExecToLog 'taskkill /f /im AloServidor.exe'
  nsExec::ExecToLog 'taskkill /f /im mautrix-whatsapp.exe'
  nsExec::ExecToLog 'taskkill /f /im mautrix-instagram.exe'
  nsExec::ExecToLog 'taskkill /f /im mautrix-meta.exe'
  nsExec::ExecToLog 'taskkill /f /im mautrix-telegram.exe'
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="${REGLA_FIREWALL}"'
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="${REGLA_FIREWALL} (puerto 8008)"'
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="Alo en el WiFi de la casa"'
  SetShellVarContext current
  Delete "$SMSTARTUP\Servidor de Aló!.lnk"
  SetShellVarContext all
  Delete "$DESKTOP\Aló!.lnk"
  RMDir /r "$SMPROGRAMS\Aló!"
  Delete "$INSTDIR\Alo.exe"
  Delete "$INSTDIR\AloServidor.exe"
  Delete "$INSTDIR\alo.ico"
  Delete "$INSTDIR\conectar-celu.html"
  Delete "$INSTDIR\CambiarClave.cmd"
  Delete "$INSTDIR\Codigo.cmd"
  Delete "$INSTDIR\AbrirAAmigos.cmd"
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKLM "${DESINSTALAR}"
  DeleteRegKey HKLM "Software\Alo"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Alo"
  SetShellVarContext current
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "¿Borrar también tus datos de Aló! en este PC?$\r$\n$\r$\nIncluye las cuentas y los chats del servidor (si lo usabas). Si dices que no, quedan guardados por si vuelves a instalarlo." IDNO fin
    RMDir /r "$APPDATA\Alo"
    RMDir /r "$LOCALAPPDATA\Alo"
  fin:
SectionEnd

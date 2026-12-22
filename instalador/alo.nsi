; ALÓ! · instalador/alo.nsi — el instalador "de la época" (asistente clásico de NSIS, como los de XP y 7).
; Lo arma scripts/instalador.sh:  makensis -INPUTCHARSET UTF8 -DVERSION=0.5.0 instalador/alo.nsi
; Páginas (0.9.1): bienvenida · términos · tipo (típica o personalizada; solo la personalizada pregunta componentes y carpeta) ·
; Cuidandroga en su ventana · instalando · fin, que solo abre Aló!. Futbolini va como botón. Las pantallas las dibuja
; scripts/imagenes-instalador.js. Honesto: los avisos son enlaces a otras páginas del autor. No se instala nada extra.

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
ShowInstDetails nevershow
AutoCloseWindow true
ManifestDPIAware true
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
!define MUI_HEADERIMAGE_BITMAP "recursos\arte\cabecera-100.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "recursos\arte\cabecera-100.bmp"
!define MUI_CUSTOMFUNCTION_GUIINIT AlMostrar
!define MUI_CUSTOMFUNCTION_ABORT AlSalir
!define MUI_COMPONENTSPAGE_SMALLDESC

Var Personal  ; 1 = instalación personalizada
Var Termino   ; 1 = ya se instaló (salir no pregunta nada)
Var Escala    ; 100, 125, 150 o 200: el tamaño de los dibujos según la pantalla
Var Pagina
Var Arte
Var ArteBmp
Var Boton
Var BotonBmp
Var Radio1
Var Radio2

; ---------- páginas ----------
!insertmacro MUI_PAGE_INIT
!define MUI_WELCOMEPAGE
!insertmacro MUI_PAGE_FUNCTION_FULLWINDOW
Page custom PaginaBienvenida DejarPagina
!define MUI_LICENSEPAGE_TEXT_TOP "Son cortos. Léelos (en serio: dicen qué se instala y qué no)."
!define MUI_PAGE_HEADER_TEXT "Los términos"
!define MUI_PAGE_HEADER_SUBTEXT "Qué se instala, qué no, y dónde quedan tus cosas."
!insertmacro MUI_PAGE_LICENSE "recursos\licencia.txt"
Page custom PaginaTipo DejarTipo
!define MUI_PAGE_CUSTOMFUNCTION_PRE SoloPersonalizada
!insertmacro MUI_PAGE_COMPONENTS
!define MUI_PAGE_CUSTOMFUNCTION_PRE SoloPersonalizada
!insertmacro MUI_PAGE_DIRECTORY
Page custom PaginaCuidandroga DejarPagina
!define MUI_PAGE_CUSTOMFUNCTION_SHOW MostrarInstalando
!define MUI_PAGE_HEADER_TEXT "Instalando Aló!"
!define MUI_PAGE_HEADER_SUBTEXT "Es un ratito. No cierres esta ventana."
!insertmacro MUI_PAGE_INSTFILES
Page custom PaginaFin DejarFin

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
  Call ElegirEscala
  StrCpy $Personal 0
  StrCpy $Termino 0
FunctionEnd

; ---------- las pantallas de Aló! (0.9.1) ----------
!macro EXTRAER_ARTE E
  ${If} $Escala == ${E}
    File "/oname=$PLUGINSDIR\bienvenida.bmp" "recursos\arte\bienvenida-${E}.bmp"
    File "/oname=$PLUGINSDIR\cuidandroga.bmp" "recursos\arte\cuidandroga-${E}.bmp"
    File "/oname=$PLUGINSDIR\fin.bmp" "recursos\arte\fin-${E}.bmp"
    File "/oname=$PLUGINSDIR\instalando.bmp" "recursos\arte\instalando-${E}.bmp"
    File "/oname=$PLUGINSDIR\cabecera.bmp" "recursos\arte\cabecera-${E}.bmp"
    File "/oname=$PLUGINSDIR\futbolini.bmp" "recursos\arte\futbolini-${E}.bmp"
  ${EndIf}
!macroend

Function ElegirEscala
  System::Call 'user32::GetDC(p 0)p.r0'
  System::Call 'gdi32::GetDeviceCaps(p r0, i 88)i.r1'
  System::Call 'user32::ReleaseDC(p 0, p r0)'
  StrCpy $Escala 200
  ${If} $1 < 108
    StrCpy $Escala 100
  ${ElseIf} $1 < 132
    StrCpy $Escala 125
  ${ElseIf} $1 < 170
    StrCpy $Escala 150
  ${EndIf}
  !insertmacro EXTRAER_ARTE 100
  !insertmacro EXTRAER_ARTE 125
  !insertmacro EXTRAER_ARTE 150
  !insertmacro EXTRAER_ARTE 200
FunctionEnd

; la cabecera de las páginas de siempre, del tamaño justo para esta pantalla
Function AlMostrar
  System::Call 'user32::LoadImage(p 0, t "$PLUGINSDIR\cabecera.bmp", i 0, i 0, i 0, i 0x10)p.r0'
  SendMessage $mui.Header.Image 0x172 0 $0
FunctionEnd

; la página completa, sin la cabecera de siempre
Function AbrirPagina
  Call muiPageLoadFullWindow
  nsDialogs::Create 1044
  Pop $Pagina
  SetCtlColors $Pagina "" "0x1A0206"
FunctionEnd
Function DejarPagina
  Call muiPageUnloadFullWindow
FunctionEnd

; el dibujo va al final (queda detrás de los botones) y centrado, sin estirarlo: así las letras salen nítidas. $R9 = el archivo
Function PonerArte
  ${NSD_CreateBitmap} 0 0 100% 100% ""
  Pop $Arte
  ${NSD_SetImage} $Arte "$PLUGINSDIR\$R9" $ArteBmp
  System::Call '*(i,i,i,i)p.r5'
  System::Call 'user32::GetClientRect(p $Pagina, p r5)'
  System::Call '*$5(i,i,i.r1,i.r2)'
  System::Free $5
  IntOp $3 517 * $Escala
  IntOp $3 $3 / 100
  IntOp $4 334 * $Escala
  IntOp $4 $4 / 100
  IntOp $1 $1 - $3
  IntOp $1 $1 / 2
  IntOp $2 $2 - $4
  IntOp $2 $2 / 2
  System::Call 'user32::SetWindowPos(p $Arte, p 1, i r1, i r2, i r3, i r4, i 0x10)'
FunctionEnd

; Futbolini, como botón de verdad (con su dibujo). En la pila: x, y (unidades de diálogo)
Function BotonFutbolini
  Pop $R2
  Pop $R1
  nsDialogs::CreateControl "BUTTON" "${WS_CHILD}|${WS_VISIBLE}|${WS_CLIPSIBLINGS}|${WS_TABSTOP}|${BS_BITMAP}" 0 $R1 $R2 104u 25u "Jugar Futbolini"
  Pop $Boton
  System::Call 'user32::LoadImage(p 0, t "$PLUGINSDIR\futbolini.bmp", i 0, i 0, i 0, i 0x10)p.r0'
  StrCpy $BotonBmp $0
  SendMessage $Boton ${BM_SETIMAGE} 0 $BotonBmp
  ${NSD_OnClick} $Boton AbrirFutbolini
FunctionEnd

Function TextoSiguiente ; $R9 = lo que dice el botón
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:$R9"
FunctionEnd

Function PaginaBienvenida
  Call AbrirPagina
  Push 217u
  Push 162u
  Call BotonFutbolini
  StrCpy $R9 "bienvenida.bmp"
  Call PonerArte
  StrCpy $R9 "&Empezar"
  Call TextoSiguiente
  nsDialogs::Show
  ${NSD_FreeImage} $ArteBmp
  ${NSD_FreeImage} $BotonBmp
FunctionEnd

Function PaginaTipo
  !insertmacro MUI_HEADER_TEXT "¿Cómo lo instalamos?" "Si no sabes, deja la típica: queda todo listo."
  nsDialogs::Create 1018
  Pop $Pagina
  ${NSD_CreateRadioButton} 10u 6u 280u 13u "&Típica (recomendada)"
  Pop $Radio1
  ${NSD_CreateLabel} 23u 21u 268u 26u "Aló!, su servidor (queda en este PC, escondido, y se enciende solo con Windows) y un acceso en el escritorio."
  Pop $0
  ${NSD_CreateRadioButton} 10u 58u 280u 13u "&Personalizada"
  Pop $Radio2
  ${NSD_CreateLabel} 23u 73u 268u 26u "Eliges qué partes instalar y en qué carpeta."
  Pop $0
  ${NSD_CreateHLine} 10u 104u 280u 1u ""
  Pop $0
  ${NSD_CreateLabel} 10u 110u 285u 26u "No se instala nada de otras empresas ni se cambia tu navegador. Para sacarlo después: Configuración > Aplicaciones > Aló!."
  Pop $0
  CreateFont $1 "$(^Font)" "9" "700"
  SendMessage $Radio1 ${WM_SETFONT} $1 1
  SendMessage $Radio2 ${WM_SETFONT} $1 1
  ${If} $Personal == 1
    ${NSD_Check} $Radio2
  ${Else}
    ${NSD_Check} $Radio1
  ${EndIf}
  nsDialogs::Show
FunctionEnd
Function DejarTipo
  ${NSD_GetState} $Radio2 $0
  StrCpy $Personal 0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $Personal 1
  ${Else}
    SetCurInstType 0
  ${EndIf}
FunctionEnd
Function SoloPersonalizada
  ${If} $Personal == 0
    Abort
  ${EndIf}
FunctionEnd

Function PaginaCuidandroga
  Call AbrirPagina
  ${NSD_CreateButton} 118u 124u 95u 17u "&Visitar el foro"
  Pop $0
  CreateFont $1 "$(^Font)" "9" "700"
  SendMessage $0 ${WM_SETFONT} $1 1
  ${NSD_OnClick} $0 AbrirCuidandroga
  StrCpy $R9 "cuidandroga.bmp"
  Call PonerArte
  ${NSD_OnClick} $Arte AbrirCuidandroga
  StrCpy $R9 "&Instalar"
  Call TextoSiguiente
  nsDialogs::Show
  ${NSD_FreeImage} $ArteBmp
FunctionEnd

; mientras copia: un dibujo debajo de la barra (donde irían los detalles)
Function MostrarInstalando
  FindWindow $0 "#32770" "" $HWNDPARENT
  System::Call '*(i,i,i,i)p.r5'
  System::Call 'user32::GetClientRect(p r0, p r5)'
  System::Call '*$5(i,i,i.r1,i.r2)'
  System::Free $5
  IntOp $3 450 * $Escala
  IntOp $3 $3 / 100
  IntOp $4 128 * $Escala
  IntOp $4 $4 / 100
  IntOp $1 $1 - $3
  IntOp $1 $1 / 2
  IntOp $2 $2 - $4
  System::Call 'user32::CreateWindowEx(i 0, t "STATIC", t "", i 0x5000000E, i r1, i r2, i r3, i r4, p r0, p 0, p 0, p 0)p.r6'
  System::Call 'user32::LoadImage(p 0, t "$PLUGINSDIR\instalando.bmp", i 0, i 0, i 0, i 0x10)p.r7'
  SendMessage $6 0x172 0 $7
FunctionEnd

Function PaginaFin
  StrCpy $Termino 1
  Call AbrirPagina
  StrCpy $R9 "fin.bmp"
  Call PonerArte
  StrCpy $R9 "&Abrir Aló!"
  Call TextoSiguiente
  GetDlgItem $0 $HWNDPARENT 3
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 2 ; se esconde, pero la X de la ventana sigue sirviendo para cerrar sin abrir
  EnableWindow $0 1
  ShowWindow $0 ${SW_HIDE}
  nsDialogs::Show
  ${NSD_FreeImage} $ArteBmp
FunctionEnd
; el instalador corre como administrador; Aló! no tiene que hacerlo: lo abre el escritorio, como si le hicieras doble clic
Function DejarFin
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\Alo.exe"'
FunctionEnd

Function AlSalir
  ${If} $Termino != 1
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "¿Seguro que quieres dejar de instalar Aló!?" IDYES +2
    Abort
  ${EndIf}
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

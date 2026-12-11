# Aló! · Lo grande que falta (análisis del 11 dic 2026, versión 0.6.1)

Pregunta de Vicente: ¿qué falta para que Aló! sea algo **funcional, en GitHub, SEGURO, ACTUALIZABLE y que la gente lo
use** (partiendo por él mismo), que se vea **genial y sin lag en Windows**, y que se pueda **defender aunque esté hecho
con IA**? Con sus ideas: Aló! como una «UI de celular» libre de redes sociales pero con sus mensajes (sin hacer un
sistema operativo, sin Linux), y donaciones en bitcoin más adelante.

---

## En 30 segundos

Aló! 0.6.1 ya hace lo difícil: un servidor propio en tu PC, WhatsApp/Instagram/Messenger/Telegram de verdad, apps para
Windows y Android, y actualización sola. Lo que falta no es «más pantallas», son **cinco cosas grandes**:

| # | Lo grande que falta | Por qué importa | Tamaño |
|---|---|---|---|
| 1 | **Avisos con la app cerrada** (Android y Windows) | Sin esto nadie lo usa como su mensajería del día a día | Mediano |
| 2 | **Firmar las actualizaciones** (y endurecer el servidor expuesto) | Hoy, quien robe la cuenta de GitHub podría mandar un servidor falso a todos | Chico-mediano |
| 3 | **Instalar sin miedo** (Microsoft Store, firma gratis, verificación de Google) | Las advertencias de Windows y Android espantan a cualquiera | Mediano (trámites) |
| 4 | **Servidor siempre encendido** (tu PC 24/7 o un servidor chico en la nube) | Si tu PC se apaga, tus amigos quedan sin Aló! | Chico (decisión + plata) |
| 5 | **Licencia, CI público y documentos de seguridad** | Es lo que hace defendible un proyecto, lo haya escrito quien lo haya escrito | Chico |

Y tu idea grande (Aló! como celular sin redes sociales) **sí se puede sin hacer un sistema operativo**: la APK puede
convertirse en la **pantalla de inicio** del celular (un «launcher»). Está en la sección 6.

---

## 1. Dónde estamos de verdad

| Pieza | Estado | Cómo se probó | Lo que no se probó |
|---|---|---|---|
| Servidor de Aló! (Go) | ✅ cuentas, chats, fotos, presencia, puentes, actualización sola | `test/prueba_servidor.js` (3 personas), `prueba_matrix.js`, `go test` | Semanas encendido seguido |
| WhatsApp, Instagram, Messenger, Telegram | ✅ con los puentes mautrix v26.11 | Puente de prueba bridgev2 de punta a punta + QR real de WhatsApp (también el `.exe` en Wine) | Escanear con un celular de verdad; Instagram/Messenger/Telegram con cuentas reales |
| Aló! para Windows (WebView2) | ✅ compila, ventana propia, actualiza la interfaz sola | Lógica en Linux/Wine | La ventana real en un Windows (WebView2 no corre en Wine) |
| APK de Android | ✅ firmada (llave de prueba), actualiza la interfaz sola | `test/prueba_actualizador_apk.sh` en el PC | Instalar en un celular real |
| Se actualiza sola | ✅ servidor, puentes, app web, `.exe` y APK | `test/prueba_actualizar.js` (incluida una huella falsa que se bota) | — |
| Sin lag | ✅ fondo en hilo aparte, animaciones solo de GPU | Medido con CPU 4× más lenta y sin tarjeta de video: 51–60 cuadros/s, 10 ms por tecla | Tu PC (el número que importa) |

**Lo primero no es programar: es que tú lo uses 3 días** (paso 0 de la escalera, sección 9). Los aparatos reales van a
mostrar cosas que ninguna prueba en la nube muestra.

---

## 2. Funcional: que tú lo uses todos los días

1. **Avisos con la app cerrada.** Es lo número uno: una mensajería que solo avisa si la tienes abierta no reemplaza a
   WhatsApp. En Android: un servicio en primer plano (con su ícono en la barra) que mantiene la conexión con tu
   servidor, o UnifiedPush/ntfy (avisos libres, sin Google). En Windows: ícono en la bandeja, partir con Windows y
   globos de aviso aunque la ventana esté cerrada.
2. **Notas de voz.** Grabar y mandar audios (la gente de WhatsApp vive de eso). Recibirlos ya funciona.
3. **Empezar chats nuevos con contactos de WhatsApp/Telegram** y crear grupos desde Aló!. El servidor ya deja pasar
   esas rutas de los puentes (`resolve_identifier`, `create_dm`, `create_group`); falta la pantalla.
4. **Respaldo.** Hoy todo vive en `%APPDATA%\Alo\servidor`. Falta un botón «Respaldar» (copiar esa carpeta con el servidor
   apagado) y uno para mover el servidor a otro PC.
5. **Lo que llega «raro» desde los puentes:** encuestas, ubicación en vivo, mensajes que se borran solos, stickers
   animados. Hoy algunos llegan como texto de aviso.

## 3. Seguro (lo más importante si tus amigos meten su WhatsApp)

Primero, la verdad incómoda que hay que decirles a tus amigos: **sus chats de WhatsApp pasan por tu PC y quedan
guardados ahí** (en el registro del servidor y en la base de datos de cada puente). Técnicamente, el dueño del servidor
podría leerlos. Es una relación de confianza, como prestar tu casa. Aló! debería decirlo en una pantalla clara antes
de conectar (consentimiento), no solo en la letra chica.

| Riesgo | Hoy | Arreglo |
|---|---|---|
| **Actualización falsa**: alguien entra a tu cuenta de GitHub y publica un `AloServidor.exe` malo; todos los servidores lo bajan solos | La huella (sha256) viene en la misma ficha, así que no protege de esto | **Firmar la ficha** con una llave ed25519 que solo tú guardas (fuera de GitHub). Servidor, `.exe` y APK traen la llave pública y botan lo que no venga firmado. Y **2FA en GitHub**, obligatorio |
| Servidor abierto a internet (Funnel) | Código de invitación, contraseñas con bcrypt, límite de intentos de entrar, admin con clave secreta | Límite de intentos también para el código de invitación; ojo: con Funnel **todo llega como si viniera del mismo PC** (no confiar en «es local»); las fotos viejas sin token deberían pedir sesión |
| Datos en el disco | Mensajes y sesiones de WhatsApp en texto plano en tu PC; los mensajes borrados siguen en el registro | Cuenta de Windows con contraseña, cifrado de disco si tu Windows lo trae, y compactar el registro (sacar lo borrado) |
| Cifrado de extremo a extremo entre gente de Aló! | No hay (las salas cifradas se ven como «mensaje cifrado») | Usar **vodozemac**, la implementación de Matrix en **Rust**, auditada, que ya usan Element y compañía; en la web se usa compilada a WebAssembly (`@matrix-org/matrix-sdk-crypto-wasm`). **Ahí es donde Rust sí vale la pena** |
| Bloqueo de cuentas por Meta | WhatsApp/Instagram/Messenger por puentes no oficiales | Uso personal, nada de mensajes masivos. El riesgo es real pero difícil de medir: Meta no publica sus criterios |

## 4. Actualizable (ya está el 80 %)

Hecho en la 0.6: ficha `descargas/version.json` con huellas, servidor que se actualiza solo (app, puentes y él mismo,
con reinicio y vuelta atrás si la versión nueva no parte), `.exe` y APK que bajan la interfaz nueva y avisan.
Falta:
- **La firma de la ficha** (sección 3). Sin eso, «actualizable» también significa «atacable».
- **Canal de prueba**: que tu PC reciba la versión nueva un día antes que tus amigos (una ficha `beta`).
- **Novedades dentro de la app**: «Aló! se actualizó: esto cambió».
- **Armar las versiones en GitHub Actions** (no en una sesión de IA): así cualquiera puede verificar que el `.exe` sale
  del código del repositorio. También lo pide la firma gratis de SignPath (sección 5).

## 5. Que la gente lo instale sin miedo

| Dónde | Problema hoy | Camino |
|---|---|---|
| Windows | «Windows protegió su PC» (el instalador no está firmado) | **Microsoft Store**: el registro es gratis para personas desde septiembre de 2025 y acepta apps Win32. **SignPath Foundation** firma gratis proyectos de código abierto (pide licencia OSI, repo público, compilación automática y 2FA). Ojo: el servicio de firma de Azure («Artifact Signing») para personas es solo para EE. UU. y Canadá |
| Android | «Apps de origen desconocido» y, desde 2027, **verificación de desarrolladores de Google** | Ya rige desde el 30 de septiembre de 2026 en Brasil, Indonesia, Singapur y Tailandia; el resto del mundo, en 2027 (las fechas exactas que circulan, enero a marzo, no están confirmadas por Google). Para probar con amigos sirve la **cuenta de distribución limitada**: hasta 20 aparatos, sin documento ni pago. Hay que registrarse en la Android Developer Console antes de que llegue a Chile |
| Todos | Hay que entender qué es «un servidor» | Una página de bienvenida en GitHub Pages con capturas, preguntas frecuentes y la letra de privacidad en simple |

## 6. Tu idea: Aló! como «celular libre de redes sociales»

No hace falta hacer un sistema operativo (ni Linux). Android deja que **cualquier app sea la pantalla de inicio**: la
que aparece al tocar el botón de inicio. Así funcionan los «launchers» minimalistas, como **Olauncher** (código abierto,
GPLv3), que existen justamente para pasar menos tiempo en el celular. Aló! puede ser eso, pero con tus mensajes adentro:

1. **Modo inicio en la APK:** Aló! como pantalla de inicio, con la hora, tus chats y una lista corta de apps que tú
   eliges (teléfono, cámara, mapas, el banco). Las demás no aparecen. Siempre con un botón visible para salir del modo.
2. **Lo que ya es parte del chiste:** «Reels vistos hoy: 0» pasa a ser una función: tiempo ahorrado, días sin redes.
3. **Después:** que los avisos de las apps que no elegiste esperen dentro de Aló! en vez de interrumpirte.

En Windows, Aló! ya es una app a pantalla completa con su propio «escritorio» (el orbe): no hace falta más.

## 7. Hermosa y sin lag en Windows (la regla para todo lo que venga)

**El lenguaje no era el problema.** El lag venía de que el fondo se dibujaba en el mismo hilo que atiende tu teclado:
Rust también se habría trabado ahí. Lo que hizo la 0.6.1 es el mismo truco de **Windows Vista**: el vidrio de Aero
corría en los PC de 2007 porque la tarjeta de video armaba la pantalla y el procesador no redibujaba nada cuadro a
cuadro (y algo parecido hace **Whisk3D**, el Blender para celulares Nokia con Symbian: no es magia del aparato, es no
desperdiciar ni un ciclo). Resultado medido: fondo animado dentro de la app a 51–60 cuadros/s con la CPU 4× más lenta.

Reglas para que no vuelva el lag:
- En el hilo principal, **menos de 8 ms de trabajo por cuadro**. Lo pesado va a un hilo aparte (Web Worker).
- Animar **solo `transform` y `opacity`** (las hace la tarjeta de video). Nada de animar sombras, filtros ni fondos.
- No redibujar lo que no cambió (la lista y el chat ya comparan antes de tocar la página).
- **Medirlo en cada versión:** convertir la medición (CPU 4× más lenta, 42 letras escritas) en una prueba que falle si
  pasa de 600 ms. Así el lag no vuelve sin que nadie se entere.

Sobre las herramientas: **Go** para el servidor (los puentes son Go, sale un solo `.exe`, compila para Windows desde
cualquier lado), **JavaScript** para la interfaz (el mismo código corre en Windows, Android y la web), y **Rust** donde
brilla de verdad: el cifrado (vodozemac). Cambiar todo a Rust hoy sería rehacer lo que funciona sin ganar fluidez.

## 8. Defenderla aunque esté hecha con IA

Lo que hace defendible un programa no es quién escribió cada línea, sino lo que cualquiera puede revisar:

| Ya está | Falta |
|---|---|
| Pruebas de punta a punta (interfaz, servidor con 3 personas, puentes, actualización, APK) | **Licencia**: hoy el repositorio no tiene ninguna (por defecto, «todos los derechos reservados»). Propuesta: **AGPL-3.0**, la misma de los puentes mautrix: impide que alguien cierre una copia y permite donaciones o cobrar por un servicio |
| Bitácora de cada versión (`TRABAJO.md`) y plan (`PLAN.md`) | **Cumplir la AGPL de los puentes**: junto a `descargas/puentes/` poner su licencia y el enlace al código exacto de cada versión |
| Dependencias fijas (`go.sum`, mautrix v0.2611.0) | **Pruebas automáticas en GitHub** (Actions) en cada cambio, con su insignia verde en el LEEME |
| Explicación honesta de riesgos en la app y en los documentos | `SECURITY.md` (cómo avisar un problema de seguridad), un dibujo de la arquitectura y la letra de privacidad |

Y una revisión de seguridad de lo delicado (tokens de los puentes, «doble títere», administración) por otra IA o una
persona, antes de abrirlo a más gente.

**Donaciones (cuando quieras):** GitHub Sponsors acepta Chile; para bitcoin sin intermediarios está BTCPay Server
(software libre que corre en tu propio servidor). Se agrega con un archivo `FUNDING.yml` y un botón discreto.

## 9. La escalera (en orden)

| Paso | Qué | Quién | Tamaño |
|---|---|---|---|
| 0 | Instalar la 0.6.1 en tu PC y tu celu, conectar tu WhatsApp, usarlo 3 días y anotar lo que moleste | Tú | 3 días |
| 1 | Seguridad básica: firmar la ficha, 2FA en GitHub, límites de intentos, fotos con sesión, licencia AGPL + avisos de los puentes, `SECURITY.md` | IA | 1–2 sesiones |
| 2 | Para usarlo diario: avisos con la app cerrada (Android y Windows), notas de voz, chats nuevos con contactos de WhatsApp | IA | 2–3 sesiones |
| 3 | Instalar sin miedo: pruebas y versiones en GitHub Actions, postular a SignPath, Microsoft Store, registrarte en la Android Developer Console (antes de 2027) | Tú + IA | Trámites + 1 sesión |
| 4 | Aló! modo celular (launcher) | IA | 2 sesiones |
| 5 | Cifrado de extremo a extremo (vodozemac), servidor en la nube para tus amigos, donaciones | IA + plata | Grande |

---

## Fuentes

- Verificación de desarrolladores de Android: [Android Developers Blog (marzo 2026)](https://android-developers.googleblog.com/2026/03/android-developer-verification-rolling-out-to-all-developers.html), [Android Central](https://www.androidcentral.com/apps-software/google-play-store/androids-sideloading-freedom-is-about-to-get-a-lot-more-complicated-worldwide), [Android Authority](https://www.androidauthority.com/android-sideloading-changes-timeline-3679204/)
- Microsoft Store gratis para personas: [Windows Developer Blog (10 sep 2025)](https://blogs.windows.com/windowsdeveloper/2025/09/10/free-developer-registration-for-individual-developers-on-microsoft-store/)
- Firma de código en Windows: [Microsoft Learn: opciones de firma](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options), [SignPath para código abierto](https://about.signpath.io/product/open-source), [SignPath Foundation](https://signpath.org/)
- Tailscale Funnel (puertos y límites de ancho de banda): [documentación de Tailscale](https://tailscale.com/docs/features/tailscale-funnel)
- Cifrado de Matrix en Rust: [vodozemac](https://github.com/matrix-org/vodozemac), [deprecación de libolm](https://matrix.org/blog/2024/08/libolm-deprecation/), [Element R](https://element.io/blog/meet-element-r-our-new-unified-crypto-implementation/)
- Riesgo de bloqueo con clientes no oficiales de WhatsApp: [foro de Privacy Guides](https://discuss.privacyguides.net/t/whatsapp-account-suspended-after-using-unofficial-android-app/15057) (testimonios; Meta no publica criterios)
- Launchers minimalistas: [Olauncher (GPLv3)](https://github.com/tanujnotes/olauncher)
- GitHub Sponsors en Chile: [documentación de GitHub](https://docs.github.com/en/sponsors/getting-started-with-github-sponsors/about-github-sponsors)
- Whisk3D (Blender en Nokia con Symbian): [80.lv](https://80.lv/articles/augmented-reality-game-ran-on-a-2007-nokia-phone)

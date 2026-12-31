# SEGURIDAD.md — qué protege Aló!, qué no, y qué falta

Revisión del 21 dic 2026 (0.8). Se repite sola: `bash scripts/rutina.sh` corre al empezar cada sesión.

## yt-dlp y Deno (0.9.6)
Aló! no los trae adentro: el dueño los activa y el servidor los baja de GitHub, de sus autores, y compara la huella SHA-256 que publican. Si no calza, no se usan. Corren sin
ajustes de afuera (`--ignore-config`), lo que escribe la persona no puede volverse una opción, y solo se aceptan enlaces de una lista de sitios conocidos.

## Cómo se entra a una cuenta, y qué cuida cada puerta
| Puerta | Quién puede usarla | Qué la cuida |
|---|---|---|
| Un clic en el PC del servidor | Quien esté sentado en ese PC, con tu sesión de Windows abierta | Clave de administración (`config.json`) que las páginas web no pueden mandar, el pedido tiene que venir de este mismo PC, y **tu candado** si lo pusiste |
| «Es mío» en el celu | Quien esté en tu WiFi **y además** alguien diga que sí en tu PC | Número que tiene que calzar, 2 minutos, una sola vez, 8 intentos cada 10 min, no funciona desde internet, y **tu candado** |
| Código de 6 números | Quien vea el código en tu PC | 5 minutos, una sola vez, 6 intentos por equipo |
| Usuario y contraseña | Quien la sepa | Solo se guarda su huella (bcrypt): **ni Aló! ni Claude pueden decirte cuál es**. Espera tras varios errores |
| Inicio ▸ Aló! ▸ Cambiar una contraseña | Quien esté en tu PC | Es el rescate: pone una nueva y **saca el candado**. Por eso el PC necesita clave de Windows |

**El candado** (patrón, contraseña, PIN o melodía): uno por cuenta, el mismo en el PC y el celu. En el servidor se guarda su huella (bcrypt) y en
cada equipo otra (PBKDF2, 210.000 vueltas). Cinco errores y a esperar: 30 s, 1 min, 2 min… hasta 30 min. Con el candado puesto,
los avisos no dicen quién escribió ni qué. **Equipos con tu cuenta:** se ven y se cierran a distancia, al tiro.

## Lo que el candado NO protege
- Tus archivos si alguien usa **tu Windows con tu cuenta abierta**, o si entra un programa malo que corre con tu usuario: ahí la llave abre. Para eso
  son la clave de Windows y no instalar cualquier cosa. (Si solo se llevan el disco o copian la carpeta, ver abajo.)
- El tráfico en un **WiFi ajeno**: en tu casa el celu le habla al PC por `http`, sin cifrar. Fuera de casa, usa la dirección `https` (Funnel).
- A quien maneje el servidor: puede ver lo que pasa por él (`LEEME.md ▸ Riesgos`).

## Lo que queda en el disco (0.9.14)
- **Mensajes, fotos, videos, archivos, cuentas de correo con sus contraseñas y lo último leído de cada una:** cifrados con AES-256-GCM (`servidor/cofre*.go`).
  Un byte cambiado se nota y no se entrega. Los mensajes van además comprimidos: abrir demora lo mismo que antes, y en un disco lento, menos.
- **La llave** sale de un código de 28 letras al azar (140 bits). En Windows lo guarda la cuenta de la persona (DPAPI): copiar la carpeta a otro PC no sirve.
  En el celu queda en la carpeta privada de Aló!, que las otras apps no pueden abrir. El **código de rescate** se ve en Privacidad (pide tu candado).
- **Lo de antes se cifra solo** y nada se borra hasta leer de vuelta la copia cifrada y comprobar que es igual (`cofre_pasar.go`). Lo prueban `cofre_test.go`,
  `test/prueba_cofre.js` y, con el programa de Windows de verdad, `scripts/pruebas-windows.sh`.
- **(0.9.14.1) Las sesiones de tus apps también:** la base de cada puente (`puentes/*/puente.db`: tu sesión de WhatsApp, de Instagram, y los nombres de tus
  contactos) va cifrada página por página con ChaCha20-Poly1305. Cada puente tiene su propia llave, que sale de la del cofre; el servidor se la pasa al
  encenderlo y no queda escrita en ninguna parte (`alo_llave.go`). El motor es SQLite con «SQLite3 Multiple Ciphers» (MIT), bajado con su huella fijada y
  comparado entre dos editores que no se conocen. Lo prueban `alo_llave_test.go`, `test/prueba_cofre.js` y `test/prueba_llave_puentes.py` (los puentes de verdad).
- **Lo que no va cifrado:** `config.json`, `servidor.log` y los registros de los puentes (qué pasó y a qué hora, sin lo que dicen tus mensajes). Lo de antes borrado
  podría recuperarse del disco con herramientas forenses: pasa con cualquier archivo borrado, y en un SSD no se puede evitar.

## Encontrado y arreglado en esta revisión
- **(0.9.14.1) La llave casi llega al registro.** Si una copia fallaba, SQLite ponía la dirección completa de la base en el mensaje de error, con la llave adentro. Se vio
  antes de publicar: ahora se tapa, y una prueba mira que no salga nunca.
- **(0.9.14) Las contraseñas de los correos estaban sin cifrar** en `correo.json` (solo con permisos del archivo), y lo último leído de cada cuenta también.
  Ahora van en el cofre, y las que ya estaban se cifran la primera vez que parte.
- **48 fallas conocidas en el servidor y 39 en Aló!.exe** (`govulncheck`): venían de Go 1.24, que ya no recibe parches. Se pasó a Go 1.26.12
  y a las últimas `golang.org/x/…`. Quedaron en **cero**, y la rutina avisa si aparece una nueva.
- **Un clic en el PC abría cualquier cuenta** sin nada más: ahora pide el candado si lo hay.
- **Cerrar un equipo a distancia** no cortaba la conexión que ya tenía abierta (podía recibir mensajes hasta 30 s más): ahora se corta al tiro.
- La administración aceptaba pedidos de este PC aunque llegaran con otro nombre (Funnel también llega como 127.0.0.1): ahora exige que sea de verdad local.

- **(0.8.1) La APK dejaba que Android respaldara sus datos en Google**, con tu sesión adentro: ya no.
- **(0.8.1) Los avisos con la app cerrada** van directo de tu servidor a tu celu. Antes de mandarle tu sesión a otra dirección (cambiaste de red),
  el servidor tiene que demostrar que es el tuyo. Con candado, el aviso no dice quién ni qué. Si cierras ese equipo a distancia, se corta al tiro.

- **(0.9) Aló! adentro del celu:** ese servidor contesta **solo al mismo celu** (`-solo-aqui`), y sus órdenes piden una llave que únicamente la APK puede
  leer. La copia PC→celu va cifrada (AES-GCM) y **solo lo tuyo**: ni chats ni sesiones ni contraseñas de otras cuentas; de los puentes viajan los
  chats, nunca la sesión (por eso hay que conectar cada app de nuevo). Lo prueba `test/prueba_dos_casas.py`.
- **(0.9) El enlace celu–PC** no deja escribir a nombre de otro ni en chats ajenos. **La sesión de Instagram** para llamar la entrega solo el
  servidor de ese equipo, con la llave de administración: ni la app web ni otro equipo la pueden pedir.
- **(0.9) El mapa** calcula las rutas en tu equipo: no se le pregunta a nadie por dónde vas.

- **(0.9.1) El iPhone conectado directo:** el código del PC tiene 12 letras al azar, dura 10 minutos y sirve una vez; después cada equipo tiene su propia
  llave de 256 bits, que se borra al cerrar su sesión. Para encontrarse usan un buzón público (ntfy) donde solo se dejan **recados cifrados** (AES-GCM):
  quien lo mire ve letras. Los mensajes **no pasan por ahí**: van directo entre el iPhone y el PC (DTLS). Para saber su dirección, los dos le preguntan a
  un servidor STUN (Cloudflare o Google), que ve la dirección de internet y nada más. Por ese camino no se puede administrar el servidor, y lo que llega
  nunca cuenta como «este PC» ni como «la casa». Lo prueba `servidor/tunel_test.go`.
- **(0.9.1) Los avisos del iPhone** pasan por Apple (iOS no permite otra cosa), pero **cifrados para ese equipo**: Apple sabe que llegó algo, no qué dice ni
  de quién. Con candado, ni en tu pantalla dice quién. El servidor solo acepta mandar avisos a Apple, Google, Mozilla y Microsoft.
- **(0.9.1) El instalador** abre Aló! como un programa normal, ya no como administrador.

## Lo que falta (en orden)
0. **Cifrado de punta a punta en los chats de Aló!** (tipo Signal, resistente a computadores cuánticos). Hoy quien maneja el servidor puede leerlos.
   El plan: la librería oficial de Signal (`libsignal`, AGPL) armada en WebAssembly — ya se comprobó que compila. Nada de criptografía inventada.
   WhatsApp e Instagram siguen con la suya hasta el puente, que corre en tu equipo.
1. **Llave propia para la APK y ficha firmada.** Hoy la APK se firma con `android/alo-pruebas.jks`, que es pública a propósito, y lo que se
   baja se comprueba con su huella, pero la huella viene del mismo lugar que el archivo: quien entre a la cuenta de GitHub de Vicente podría
   publicar un Aló! falso y todos lo instalarían solos. **Mientras tanto: verificación en dos pasos en GitHub.** El arreglo de fondo es una
   llave que guarda Vicente (fuera de GitHub) y que Aló! comprueba antes de instalar. Cambiar la llave de la APK obliga a reinstalarla una vez.
2. **https también adentro de la casa** (certificado propio que el celu aprende al vincularse).

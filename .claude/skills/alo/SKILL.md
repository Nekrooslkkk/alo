---
name: alo
description: Cómo se trabaja en Aló! (mensajero que junta WhatsApp, Instagram, Telegram y correo, de Vicente). Úsala siempre que se toque este repo, por cualquier motivo (arreglar, agregar, diseñar, publicar, responder dudas de Aló!). Trae el orden de trabajo, el estándar de calidad y los errores que ya se cometieron, convertidos en reglas.
---

# Trabajar en Aló!

`CLAUDE.md` dice cómo está hecho. Esto dice **cómo trabajar** para que quede bien a la primera.

## El orden
1. `bash scripts/rutina.sh`. Lo que salga con ✘ va primero.
2. `PEDIDOS.md`: la lista de Vicente, con su estado. Lo nuevo que pida se anota ahí **antes** de partir, con sus palabras. Al terminar algo, cambia su estado.
3. Reproduce el error antes de arreglarlo. Si no puedes, dilo, y deja un registro que lo muestre la próxima vez.
4. Arregla la causa, deja la prueba que lo habría cazado y su línea en `ERRORES.md`.
5. `bash scripts/suites.sh <las que toca>` mientras trabajas; todas antes de publicar.
6. Mira las capturas con tus ojos: PC, PC bajo (620 de alto) y celu; claro y oscuro si tocaste colores.
7. `bash scripts/publicar.sh <versión> <mensaje.txt>`. Publica temprano: algo listo sin publicar no le sirve a nadie.

## Estándar: algo está listo cuando
- Funciona con el servidor de verdad y con datos **con la forma de los de verdad**, no solo con la muestra.
- Responde al tiro. Si se demora, muestra avance real; si falla, dice en castellano qué pasó y qué tocar.
- Se puede usar mientras lo demás carga, en un PC lento (`prueba_carga.js` lo mide a 4 veces más lento).
- Sirve con mouse, con el dedo y con el teclado. Nada queda fuera de la pantalla.
- Se ve como Aló!: Dark Aero, cuadrado, letra de Windows antigua, cada acción en un solo lugar.
- Tiene su parada en el Paseo si es un botón nuevo, y su revisión en `js/doctor.js` si es algo que puede fallar en el equipo de la persona.
- Lo que no se pudo probar está dicho, con lo que tiene que hacer Vicente para confirmarlo.

## Errores que ya cometí, y la regla que dejaron
**Creer que funciona**
- La prueba usaba contactos con número; los de verdad vienen como `@whatsapp_lid-…`, y durante semanas nadie pudo llamar. → Copia la forma de los datos reales.
- La prueba del mapa decía «todo bien» con el mapa vacío, y la del Paseo con botones que no existían. → Prueba lo que se ve, no que el código corrió.
- Decía «publicado» en Instagram sin haber publicado. → Un ✓ solo con la respuesta de la otra app.
- Una prueba que falla a veces es un error que todavía no entiendes. No la repitas hasta que pase: búscalo. Provócalo a propósito (muchas veces, con el equipo lento)
  y que diga qué había en pantalla: así salió que una prueba tocaba «al primero de la lista» y le escribía a otra persona.
- Lo que depende de internet se prueba **varias veces** antes de publicar: YouTube rechazaba 1 de cada 3 búsquedas, y con una sola prueba parecía perfecto.
- Una prueba nueva tiene que **fallar con la versión anterior**. Compruébalo (`git archive` a otra carpeta y otro puerto): una mía hacía clic en el lugar equivocado.

- Un dato con «98 % de seguridad» estaba malo (los Ekono que cerraron). → Ninguna fuente sola: se cruzan, y manda la de la misma empresa.
- Rearmar el audio en cada movimiento de una perilla lo mató. → Lo que está sonando se arma una vez; después solo cambian números.
- La prueba de los videos usaba un archivo entero, y los de verdad vienen en pedacitos: nunca partían. → Antes de publicar algo que usa internet, úsalo con lo real y **mide cuánto demora**.
- Mostré videos sin mirar si traían archivo. → Lo que se ofrece, se revisa antes. Y si igual falla, se dice y se ofrece otro.

- Una prueba contaba cuántos había en la llamada y pasaba, con todos llamados «Alguien». → Mira la captura, y que la prueba lea lo que lee la persona.

- Las micros en vivo «estaban listas», pero había que adivinar que se abría un paradero. → Lo nuevo se ve sin buscarlo, y si no se puede, dice por qué.
- La letra de emojis cargaba bien y no dibujaba nada; aquí no se notaba porque la máquina trae otra igual instalada. → Lo que se empaqueta se prueba SOLO, sin lo que ayude el equipo.
- Convertí la voz con IA porque medía bien el tono, y se entendía peor. → Mide lo que le importa a la persona (que se entienda), y compara con lo simple.

**Entender mal lo que pidió**
- Pidió descargar música y le hice una tienda de discos libres; quería cualquier canción. → Haz lo que pidió, no una versión más chica. Si hay un límite, dilo en una frase y ofrece lo más cercano.
- Hice ventanas «externas» que eran dibujos adentro de la app. → Si la palabra puede ser dos cosas, la más literal.
- Le puse un botón que lo mandaba a Instagram, cuando la idea es no abrir Instagram. → Relee los lemas antes de poner un botón.
- Puse una voz mala porque «tenía voz». → Si no está a la altura, no sale. Que falte es mejor que que suene mal.

**Lo que se rompe siempre**
- Rehacer con `innerHTML` algo que la persona puede estar tocando: se pierden clics, videos y el cursor. → Cambia solo lo que cambió.
- Cerrar algo sin soltar lo que usaba: micrófono, chat de práctica, procesos, llaves. → Todo lo que se abre tiene su `alCerrar`.
- Suponer dónde está un archivo, un puerto o una ventana: Aló! se actualiza y corre desde otra carpeta. → Se busca, no se supone.
- Dos cosas a la vez: dos puentes, dos lecturas, dos servidores. → ¿Qué pasa si esto corre dos veces?
- Escribir encima de un archivo de datos. → Se escribe aparte y se cambia de una vez.
- Disco lleno, sin internet, PC suspendido o apagado. → Se prueba, y se avisa.
- Reemplazos de texto en scripts: si no calzan una sola vez, que fallen fuerte.

**Con Vicente**
- Le subí el tono a su voz, medí que se entendía y la publiqué: sonaba ridícula. → Medir si se entiende no es saber si suena bien. Decirle qué no puedo juzgar, y mandarle la muestra ANTES de publicar.
- Pidió «usar mi voz, editada», y le hice una inventada. → Si pide partir de algo suyo, se parte de eso. Si no resulta, se le dice; no se cambia por otra cosa.
- El celu quedó bloqueado en una ventana vacía, con la ✕ muerta, que volvía en cada inicio. Mi prueba de «llevar todo al celu» no tenía ninguna app por conectar, que es justo lo que tiene una persona
  de verdad. → Las pruebas de un cambio grande se hacen con una cuenta USADA: apps conectadas, miles de fotos y un equipo lento. Y el registro del servidor de Vicente
  (`%APPDATA%\Alo\servidor\servidor.log`, solo leer) cuenta la verdad con horas y minutos: mirarlo antes de adivinar.
- «Pasó una micro y no se vio»: mis pruebas revisaban que salieran micros, no que saliera LA que pasa. El servidor de mentira siempre contestaba bonito. → Grabar lo que contesta el de verdad,
  reproducir su caso, medir antes y después. Y buscar TODAS las causas: eran cinco.
- Una ficha que informa también apagaba. → Lo que informa no apaga nada. Apagar se pide con todas sus letras.
- Las micros en vivo pasaban por su PC, y las probó en la calle. → Probar cada cosa del celu con el PC apagado.
- El mapa escondía lo que no era «lo mejor». → Recomendar, sí; esconder, no. La persona elige.
- Le pedí permisos a cada rato. → Avanza. Pregunta solo si es suyo decidirlo, y junta las preguntas al final.
- Su PC es suyo: solo mirar, nada de pantallas ni mensajes, no borrar nada sin preguntar, y si dice que no se usa, no se usa.
- Tiene un límite de uso. → Comandos cortos, pruebas en paralelo, publicar por partes.

## No se negocia
- Nada de llaves ni datos personales en el repo. Nunca aflojar un candado para que pase una prueba.
- Sin logos reales de otras empresas; recursos solo con licencia libre.
- YouTube se ve en nuestro reproductor porque Vicente lo decidió. Si YouTube pide probar que no eres un robot, no se insiste ni se busca un rodeo. Los programas de afuera se comprueban con su huella.
- No se reescribe lo publicado, no se crean PR sin que los pida. **La 1.0 la da Vicente.**

## Cómo hablarle
Español chileno, de amigo, sin tecnicismos sueltos. Primero qué quedó, después qué no y por qué, y qué tiene que tocar él. Si algo no se puede: por qué, y cómo se soluciona.

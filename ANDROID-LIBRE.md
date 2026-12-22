# Android sin pedir permiso — la propuesta de Aló!

21 dic 2026. Qué pasa con las APK en 2027 y qué hacemos. La regla: que nadie tenga que pagar ni entregar su carnet para usar
una app hecha por otra persona. Cada dato tiene su fuente; lo que es idea nuestra dice **(idea)**.

## Qué cambia de verdad
- Google va a exigir que quien haga una app esté **registrado con su identidad**. Empezó el 30 sep 2026 en Brasil, Indonesia, Singapur y
  Tailandia; **la expansión mundial parte en enero de 2027**, primero en Google Play y otras seis tiendas (Samsung, Honor, Oppo, Xiaomi,
  Transsion y Vivo). [Diario Estrategia, 20 nov 2026][1] · [Google][2]
- **No es una prohibición total.** Las apps ya instaladas siguen funcionando, pero para *actualizar* una de alguien no registrado hay que usar
  una de las salidas de abajo. [Android Authority, 1 oct 2026][3]
- Salidas oficiales: instalar **desde un computador (ADB), sin espera ni límites**; o el **«flujo avanzado»**: Opciones de desarrollador,
  reiniciar, esperar 24 horas una sola vez y elegir «permitir siempre». [Android Authority][3]
- Hay una cuenta gratis y sin carnet para hasta **50 equipos** que tú autorizas uno por uno; igual pide cuenta de Google con nombre y dirección. [Google][4]
- Los celus sin los servicios de Google (GrapheneOS, LineageOS, /e/OS) no aplican la medida. [Android Authority][3]
- **No encontré** una fecha específica para Chile, ni cuándo le toca a las APK bajadas a mano acá. Hay que mirarlo desde enero.

## La jugada: Aló! ya tiene lo que la mayoría no tiene
Casi todas las apps dependen de la APK para existir. Aló! tiene **un computador tuyo al lado** (el servidor) y una APK que es solo **la
cáscara**: la app de adentro se cambia sola, sin pasar por Android. De ahí salen cuatro capas, y si te cierran una, queda la otra.

### 1. La cáscara que casi nunca cambia — ✅ hecho en la 0.8
La APK que ya tienes sigue sirviendo, y lo nuevo llega por dentro. Desde la 0.8 la ficha dice en qué versión cambió **de verdad** la APK
(`nativo`): si no cambió, no se te pide nada. Meta: una o dos APK al año.

### 2. Tu PC es tu tienda — (idea) lo próximo
Si ADB desde un computador está permitido, **que lo haga Aló!**: «Conectar mi celu» en el PC le instala y le actualiza Aló! al celu por el WiFi.
La persona ve dos pasos con dibujos (activar *Depuración inalámbrica* y escribir el código que sale), una sola vez. Después, tu PC lo mantiene
al día sin cables. Es la regla de Google usada a favor de la gente: tú instalas en tu propio celu, desde tu propio computador.
- *Lo difícil:* cada marca esconde el menú en otra parte, y dejar la depuración prendida es una puerta: Aló! la apaga al terminar y lo explica.
- *Listo cuando:* alguien que no sabe de computación lo logra solo en menos de 3 minutos.

### 3. Aló! sin APK — la base ya existe
La web de Aló! se puede agregar a la pantalla de inicio y abre como app, **también en iPhone**, donde nunca hubo APK. Nadie tiene que
autorizarla. Le faltan los avisos con la app cerrada (Web Push desde tu propio servidor) y necesita la dirección `https` (Funnel).
- *Lo que se pierde:* llamadas de Instagram en el celu y buscar el PC solo en el WiFi. Lo demás funciona igual.

### 4. El instalador del barrio — (idea)
Lo de la capa 2, pero entre personas: quien ya tiene Aló! en su PC se lo instala a su mamá, al centro de alumnos o a la junta de vecinos. El
mismo botón sirve para **cualquier app libre de una lista abierta** (las de F-Droid, por ejemplo), no solo para Aló!. La tienda deja de ser
una empresa y pasa a ser alguien que conoces. Con reglas: solo apps con su código a la vista, la huella comprobada en el PC, y siempre se
muestra qué se instala y quién lo hizo.

### 5. El celu es su propio servidor — ✅ hecho en la 0.9
Con Aló! corriendo adentro del celular, nadie necesita un PC, una cuenta ni pagar algo: la APK se baja gratis de la página del proyecto, el código está a
la vista, y no hay un servidor central que cobrar ni que apagar. Las actualizaciones entran solas con un permiso que se da **una vez** (Android 12 o
más nuevo). Si la medida de Google llega a Chile en 2027, el camino de arriba sigue: el «flujo avanzado» (una espera de 24 horas, una sola vez) o
instalarla desde un computador. Revisado de nuevo el 22 dic 2026: las reglas son las mismas que se cuentan arriba.

## Y afuera de la pantalla: Chile tiene un caso abierto
La **Fiscalía Nacional Económica demandó a Google** ante el Tribunal de Defensa de la Libre Competencia el 8 de mayo de 2025, justo por poner
trabas a **la distribución de aplicaciones en Android**: dice que tiene el **95 %** de ese mercado en Chile y pidió una multa de casi US$ 89
millones. Partió por **la denuncia de un particular**. [FNE][5]

Lo mejor: la acusación ya habla de esto con todas sus letras. Dice que Google **«entorpece la descarga vía web de aplicaciones […] mediante
fricciones innecesarias»**, y le pide al Tribunal obligarla a **eliminar los mensajes y pasos injustificados que desincentiven bajar apps por
fuera de Google Play**. Esperar 24 horas y reiniciar el celu para instalar una app libre calza justo ahí. Ese es el argumento (nuestro: ningún
tribunal lo ha dicho).
*Ojo:* es una acusación, no una condena, y no encontré sentencia al 21 dic 2026.

Lo que se puede hacer, de menos a más:
1. **Juntar pruebas:** cuando la medida llegue a Chile, grabar qué le pasa a una persona común al instalar una app libre. Aló! puede ser el caso.
2. **Denunciar a la FNE** (es gratis y la hace cualquiera en su sitio), citando ese caso y mostrando que el registro obligatorio es otra fricción de las que ya acusó.
3. **Contarlo:** es un reportaje chileno que casi nadie ha hecho, y Vicente estudia periodismo.
4. **Sumarse** a [Keep Android Open][6] y a la [carta de F-Droid][7], que les pide a quienes hacen apps no registrarse.

## Lo que recomiendo
Capas 1 y 3 para todos, la 2 como próxima gran función, y la 4 cuando la 2 funcione. **No registrarse por ahora.** La cuenta de 50 equipos
queda de paracaídas, sabiendo su costo: te ata a que Google te la pueda quitar. Se vuelve a mirar en marzo de 2027.

[1]: https://www.diarioestrategia.cl/texto-diario/mostrar/6101730/google-expandira-nivel-global-verificacion-desarrolladores-android-enero-2027
[2]: https://developer.android.com/developer-verification
[3]: https://www.androidauthority.com/how-to-bypass-android-developer-verification-sideloading-rules-3718002/
[4]: https://developer.android.com/developer-verification/guides/limited-distribution
[5]: https://www.fne.gob.cl/fne-acusa-a-google-por-abuso-de-posicion-dominante/
[6]: https://keepandroidopen.org/
[7]: https://f-droid.org/en/2026/02/24/open-letter-opposing-developer-verification.html

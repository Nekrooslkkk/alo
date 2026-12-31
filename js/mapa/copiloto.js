"use strict";
/* ALÓ! · js/mapa/copiloto.js — la voz del camino (0.9.12). Habla la voz de Aló! (se elige en Opciones): frases cortas en voz/mapa/*.mp3 y voz/el/mapa/*.mp3, que se
   juntan («En doscientos metros,» + «dobla a la derecha»). El nombre de la calle va escrito; si quieres oírlo, lo dice la voz de tu equipo (Opciones del camino).
   También avisa fuera de Aló!: en el celu queda un aviso fijo con la próxima indicación (android/…/ServicioViaje.java), y en el PC sale el de siempre. */
(function (raiz) {
  const A = () => raiz.AloAndroid, LISTA = ["m50", "m100", "m150", "m200", "m300", "m400", "m500", "km1", "der", "izq", "der-suave", "izq-suave", "u", "salida-der", "salida-izq", "entrar", "seguir", "rot1", "rot2", "rot3", "rot4", "rot5", "llegar", "parada", "salir", "camina-paradero", "camina-estacion", "camina-destino", "sube-micro", "sube-metro", "sube-cole", "viene", "cerca", "arriba", "prepara", "baja", "fuera"];
  const cajon = new Map(); let turno = 0, actual = null, conVoz = true;
  const de = () => (vozElegida() === "el" ? "voz/el/mapa/" : "voz/mapa/"), pieza = k => { const f = de() + k + ".mp3"; let a = cajon.get(f); if (!a) { a = new Audio(f); a.preload = "auto"; cajon.set(f, a); } return a; };
  /* las que casi siempre hacen falta quedan cargadas al partir: así no se atrasan, y sirven sin internet */
  const calentar = () => LISTA.forEach(k => { try { pieza(k).load(); } catch (e) { /* sin audio */ } });
  function callar() { turno++; if (actual) { try { actual.pause(); } catch (e) { /* ya no sonaba */ } actual = null; } if (raiz.speechSynthesis) speechSynthesis.cancel(); if (A() && A().callar) A().callar(); }
  const suena = (k, n) => new Promise(ok => {
    const a = pieza(k); actual = a; let t = 0; const fin = () => { clearTimeout(t); a.onended = a.onerror = null; ok(n === turno); }; a.onended = fin; a.onerror = fin; t = setTimeout(fin, 6000);
    try { a.currentTime = 0; } catch (e) { /* aún no carga */ } const p = a.play(); if (p && p.catch) p.catch(fin);
  });
  const metros = d => (d >= 850 ? "km1" : "m" + [50, 100, 150, 200, 300, 400, 500].reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a)));
  /* el texto con la voz del equipo (la del celu; en el navegador, la que haya) */
  function equipo(t) {
    if (A() && A().decir) return A().decir(t); if (!raiz.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(t), v = speechSynthesis.getVoices(), es = v.find(x => /es[-_](CL|419|US|MX|AR)/i.test(x.lang)) || v.find(x => /^es/i.test(x.lang)); if (es) u.voice = es; u.lang = es ? es.lang : "es-CL"; speechSynthesis.speak(u);
  }
  /* claves: las piezas a juntar · nombre: la calle, solo si la persona quiere oírla */
  let habla = 0;
  async function decir(claves, nombre) { if (!conVoz || !claves.length) return; callar(); const n = turno; habla++; try { for (const k of claves) if (!(await suena(k, n))) return; if (n === turno && nombre && Almacen.leer("rutas.calles", false)) equipo(nombre); } finally { habla--; } }
  /* fuera de Aló!: {titulo, texto, que: ícono, alerta} */
  let ultimo = "", ensayo = false; /* en un ensayo no se avisa nada afuera: no estás en camino */
  function avisar(o) {
    if (ensayo) return;
    const clave = JSON.stringify([o.titulo, o.texto]); if (A() && A().viaje) { if (clave !== ultimo || o.alerta) A().viaje(JSON.stringify(Object.assign({ si: true }, o))); ultimo = clave; return; }
    ultimo = clave; if (!o.alerta || document.visibilityState === "visible" && document.hasFocus()) return;
    if (raiz.aloAvisoAfuera) return raiz.aloAvisoAfuera({ titulo: o.titulo, texto: o.texto });
    try { if (raiz.Notification && Notification.permission === "granted") { const f = r => r.showNotification(o.titulo, { body: o.texto, tag: "alo-viaje", renotify: true, icon: "img/iconos/alo-192.png" }); if (navigator.serviceWorker) navigator.serviceWorker.ready.then(f).catch(() => {}); else new Notification(o.titulo, { body: o.texto, tag: "alo-viaje" }); } } catch (e) { /* sin avisos */ }
  }
  raiz.Copiloto = {
    LISTA, decir, hablando: () => habla > 0, callar, metros, avisar, calentar, voz(si) { conVoz = si; if (!si) callar(); },
    partir(solo) { ensayo = !!solo; ultimo = ""; calentar(); if (!solo && !A() && raiz.Notification && Notification.permission === "default") try { Notification.requestPermission(); } catch (e) { /* no se puede */ } },
    parar() { callar(); ultimo = ""; if (!ensayo && A() && A().viaje) A().viaje('{"si":false}'); ensayo = false; }
  };
})(window);

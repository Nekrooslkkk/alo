/* el Paseo por Aló! en un Windows de verdad (ALO_PRUEBA_DE=paseo): que la voz suene, que las escenas vayan fluidas y que sacar la conversación de la app funcione */
(async () => {
  const r = { pasos: [] }, cero = performance.now(), espera = ms => new Promise(o => setTimeout(o, ms)), pide = (q, d = "") => window.aloPrueba(q, d), errores = [];
  const anota = (q, v) => { r.pasos.push([Math.round(performance.now() - cero), q, v]); pide("avance", JSON.stringify(r)); };
  window.addEventListener("error", e => errores.push(e.message)); window.addEventListener("unhandledrejection", e => errores.push("promesa: " + (e.reason && e.reason.message || e.reason)));
  const hasta = async (f, s = 15) => { const z = performance.now() + s * 1000; while (performance.now() < z) { if (f()) return true; await espera(100); } return false; }, en = id => hasta(() => Paseo._.donde() === id), prox = () => document.querySelector("#paseo [data-p=prox]").click();
  const cps = async ms => { let n = 0, u = performance.now(), peor = 0; const fin = u + ms; await new Promise(o => { const c = () => { const a = performance.now(); peor = Math.max(peor, a - u); u = a; n++; a < fin ? requestAnimationFrame(c) : o(); }; requestAnimationFrame(c); }); return { cps: Math.round(n * 1000 / ms), peor: Math.round(peor) }; };
  const largas = [];
  try {
    await espera(1000); const f = document.querySelector("#lgNombre"); f.value = "Prueba"; document.querySelector("#lgClave").value = "clave123"; document.querySelector(".flecha").click(); await espera(3500); await pide("encima");
    const suena = []; const A = window.Audio; window.Audio = function (u) { const a = new A(u); a.volume = 0.02; a.addEventListener("playing", () => suena.push(u.split("/").pop())); a.addEventListener("ended", () => suena.push("fin " + u.split("/").pop())); return a; }; /* bajito: puede haber alguien usando el PC */
    new PerformanceObserver(l => l.getEntries().forEach(e => largas.push([Math.round(e.startTime - cero), Math.round(e.duration)]))).observe({ entryTypes: ["longtask"] });
    const mide = async (q, f) => { const a = performance.now(); const x = f(); if (x && x.then) await x; anota("ms: " + q, Math.round(performance.now() - a)); };
    anota("la app, antes", await cps(1500)); await mide("abrir la portada", () => Paseo.abrir()); anota("portada", await cps(2500));
    await mide("despertar el sonido", () => Sonido.despertar()); anota("con sonido", await cps(1200)); await mide("un audio", () => new A("voz/hola.mp3").load()); anota("con audio", await cps(1200));
    await mide("partir", () => document.querySelector("#paseo [data-p=partir]").click()); anota("hola, al tiro", await cps(1500)); await en("hola"); await espera(1500); anota("hola", await cps(2500)); anota("foto", await pide("foto", ""));
    anota("pasa sola cuando termina la voz", await en("todo")); await espera(3000); anota("todo", await cps(2500)); prox(); await en("orbe"); await espera(1500); prox();
    await en("lista"); prox(); await en("escribe"); prox(); await en("zumbido"); prox(); anota("tiene la parada de Windows", await en("afuera")); await espera(1500); const fi = document.querySelector(".fila[data-chat=paseo]"); fi.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); anota("la conversación sale", await hasta(() => Ventanas.existe("chat:paseo") && Afuera.tiene("chat:paseo"), 5));
    anota("y sigue sola", await en("estados")); await espera(1500); anota("se llevó la ventana", !Ventanas.existe("chat:paseo")); anota("estados", await cps(2000)); prox(); await en("salir"); await espera(1000); anota("mapa y música", await cps(2500)); Paseo.salir(); await espera(600); anota("no queda nada", !App._S.chats.paseo); anota("voces que sonaron", suena); anota("foto final", await pide("foto", ""));
  } catch (e) { errores.push("se cayó: " + e.message + " " + String(e.stack).split("\n")[1]); }
  r.largas = largas; r.errores = errores; await pide("fin", JSON.stringify(r, null, 1));
})();

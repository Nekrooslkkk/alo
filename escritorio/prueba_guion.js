/* el guion de la prueba en un Windows de verdad (escritorio/prueba.go). Usa los chats de muestra: nunca una cuenta */
(async () => {
  const r = { pasos: [], motor: navigator.userAgent.replace(/.*Edg\//, "Edge ") }, espera = ms => new Promise(o => setTimeout(o, ms)), cero = performance.now(), anota = (q, v) => { r.pasos.push([Math.round(performance.now() - cero), q, v]); window.aloPrueba("avance", JSON.stringify(r)); };
  const errores = []; window.addEventListener("error", e => errores.push(e.message)); window.addEventListener("unhandledrejection", e => errores.push("promesa: " + (e.reason && e.reason.message || e.reason)));
  const pide = (q, d = "") => window.aloPrueba(q, d);
  try {
    await espera(1200);
    if (!document.querySelector("#app .fila")) { const en = document.querySelector("#lgSrvQuitar"); if (en) en.click(); await espera(300); const f = document.querySelector("#lgNombre"); if (f) { f.value = "Prueba"; document.querySelector("#lgClave").value = "clave123"; document.querySelector(".flecha").click(); } await espera(2500); }
    anota("entró con los chats de muestra", !!document.querySelector("#app .fila")); anota("sabe sacar ventanas", Afuera.puede());
    const ch = Object.values(App._S.chats).find(c => /juanito/i.test((App._S.contactos[c.contacto] || {}).nombre || "")).id, id = "chat:" + ch;
    await espera(7500); const t0 = performance.now(); window.aloAparte(ch); anota("salió de la app", Afuera.tiene(id)); anota("demoró en abrir (ms)", Math.round(performance.now() - t0)); await pide("encima"); { const v = [...DOCS][0].defaultView, t2 = performance.now(); let n = 0; const c = () => { if (++n < 40) v.requestAnimationFrame(c); if (n === 1 || n === 2 || n === 30) anota("cuadro " + n + " de la ventana (ms)", Math.round(performance.now() - t2)); }; v.requestAnimationFrame(c); anota("se ve", [v.document.visibilityState, v.document.hasFocus()]); } await espera(500); anota("foto a los 0,5 s", await pide("foto", id + "/a")); await espera(2500);
    const m1 = JSON.parse(await pide("medidas", id)); anota("medidas", m1); anota("foto del chat", await pide("foto", id));
    const doc = [...DOCS][0], w = doc.defaultView; anota("el diseño llena la ventana", [w.innerWidth, w.innerHeight, w.devicePixelRatio, Math.round(doc.querySelector(".ventana").getBoundingClientRect().width)]);
    const tx = doc.querySelector("textarea"); tx.value = "Escrito desde una ventana de verdad"; tx.dispatchEvent(new w.Event("input", { bubbles: true })); doc.querySelector(".orbe-enviar").click(); await espera(500); anota("manda mensajes", [...doc.querySelectorAll(".burbuja")].some(b => /ventana de verdad/.test(b.textContent)));
    await window.aloAfuera("max", id, ""); await espera(700); const m2 = JSON.parse(await pide("medidas", id)); anota("maximiza", m2.max && doc.documentElement.classList.contains("af-max")); anota("foto maximizada", [m2.an, m2.al]); await window.aloAfuera("max", id, ""); await espera(500);
    await window.aloAfuera("min", id, ""); await espera(700); anota("minimiza", JSON.parse(await pide("medidas", id)).min); await window.aloAfuera("frente", id, ""); await espera(600); anota("vuelve", !JSON.parse(await pide("medidas", id)).min); await espera(1500); anota("foto después de volver", await pide("foto", id + "/a"));
    const t1 = performance.now(); window.aloOpciones(); anota("Opciones sale", Afuera.tiene("opciones")); anota("demoró Opciones (ms)", Math.round(performance.now() - t1)); await pide("encima"); await espera(1400); anota("foto de Opciones", await pide("foto", "opciones")); anota("foto de la app", await pide("foto", ""));
    const cuantas = Date.now(); for (let i = 0; i < 5; i++) Ventanas.abrir({ id: "carga" + i, titulo: "Ventana " + i, ancho: 320, alto: 220, contenido: "<p>hola</p>" }); anota("abrir 5 más (ms)", Date.now() - cuantas); await espera(900); anota("abiertas a la vez", +(await pide("quedan"))); for (let i = 0; i < 5; i++) Ventanas.cerrar("carga" + i); await espera(700);
    await pide("xdewindows", id); await espera(700); anota("la X de Windows la cierra", !Ventanas.existe(id)); Ventanas.cerrar("opciones"); await espera(600); anota("quedan abiertas", +(await pide("quedan")));
    if (performance.memory) anota("memoria de la app (MB)", Math.round(performance.memory.usedJSHeapSize / 1048576));
  } catch (e) { errores.push("se cayó: " + e.message + " " + String(e.stack).split("\n")[1]); }
  r.errores = errores; await pide("fin", JSON.stringify(r, null, 1));
})();

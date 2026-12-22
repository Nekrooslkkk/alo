/* los avisos en un Windows de verdad (ALO_PRUEBA_DE=avisos): con Aló! minimizada, tapada y al frente. Con los chats de muestra */
(async () => {
  const r = { pasos: [] }, cero = performance.now(), espera = ms => new Promise(o => setTimeout(o, ms)), pide = (q, d = "") => window.aloPrueba(q, d);
  const anota = (q, v) => { r.pasos.push([Math.round(performance.now() - cero), q, v]); pide("avance", JSON.stringify(r)); }, errores = [];
  window.addEventListener("error", e => errores.push(e.message)); window.addEventListener("unhandledrejection", e => errores.push("promesa: " + (e.reason && e.reason.message || e.reason)));
  let n = 0; const llega = (id, texto) => App.recibir(id, { id: "prueba" + (++n), t: Date.now(), de: "el", texto }), mira = async f => JSON.parse(await pide("aviso", f || ""));
  try {
    await espera(1200); const f = document.querySelector("#lgNombre"); f.value = "Prueba"; document.querySelector("#lgClave").value = "clave123"; document.querySelector(".flecha").click(); await espera(3500);
    const de = x => Object.values(App._S.chats).find(c => x.test((App._S.contactos[c.contacto] || {}).nombre || "")).id, juan = de(/juanito/i), mama = de(/mam/i);
    window.aloAbrirChat(juan); await espera(500); anota("al partir", { foco: document.hasFocus(), aviso: await mira() });
    await window.aloVentana("min"); await espera(1200); anota("minimizada", { foco: document.hasFocus(), dice: document.visibilityState });
    llega(mama, "¿A qué hora llegas?"); await espera(1500); anota("minimizada: otro chat", await mira("otro")); anota("adentro no queda nada", !document.querySelector("#toasts .toast"));
    await espera(9800); anota("se fue el primero", await mira()); llega(juan, "Este es el chat que dejaste abierto"); await espera(1500); anota("minimizada: el chat abierto", await mira("abierto")); anota("y no se da por leído", [App._S.chats[juan].noLeidos, esMovil(), innerWidth]);
    App._S.contactos[App._S.chats[mama].contacto].foto = location.origin.replace("127.0.0.1", "localhost") + "/img/iconos/alo-64.png"; llega(mama, "Con foto de otra dirección (como Instagram)"); await espera(1800); anota("con foto de otra dirección", await mira("foto"));
    await espera(10500); anota("se fue solo", await mira());
    await window.aloVentana("max"); await espera(1500); anota("de vuelta", { foco: document.hasFocus(), leido: !App._S.chats[juan].noLeidos });
  } catch (e) { errores.push("se cayó: " + e.message + " " + String(e.stack).split("\n")[1]); }
  r.errores = errores; await pide("fin", JSON.stringify(r, null, 1));
})();

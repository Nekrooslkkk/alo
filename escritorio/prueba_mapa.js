/* el Mapa de Aló! en un Windows de verdad (ALO_PRUEBA_DE=mapa): cuántos cuadros por segundo da al moverlo, y qué lo frena. Con los chats de muestra */
(async () => {
  const r = { pasos: [] }, cero = performance.now(), espera = ms => new Promise(o => setTimeout(o, ms)), pide = (q, d = "") => window.aloPrueba(q, d), errores = [];
  const anota = (q, v) => { r.pasos.push([Math.round(performance.now() - cero), q, v]); pide("avance", JSON.stringify(r)); };
  window.addEventListener("error", e => errores.push(e.message)); window.addEventListener("unhandledrejection", e => errores.push("promesa: " + (e.reason && e.reason.message || e.reason)));
  try {
    await espera(1000); const f = document.querySelector("#lgNombre"); f.value = "Prueba"; document.querySelector("#lgClave").value = "clave123"; document.querySelector(".flecha").click(); await espera(2500);
    const t0 = performance.now(); Rutas.abrir(); while (!Rutas._.listo && performance.now() - t0 < 25000) await espera(100); anota("el mapa abrió (ms, bajando todo por primera vez)", Math.round(performance.now() - t0)); await pide("encima"); await espera(1500);
    const M = Rutas._.mapa, d = M.getContainer().ownerDocument, v = d.defaultView, g = M.getCanvas().getContext("webgl2") || M.getCanvas().getContext("webgl"), x = g && g.getExtension("WEBGL_debug_renderer_info");
    anota("equipo", { video: x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : "?", lienzo: [M.getCanvas().width, M.getCanvas().height], escala: v.devicePixelRatio, afuera: d !== document, capas: M.getStyle().layers.length });
    const mover = async (que, z, ms = 1700) => {
      M.jumpTo({ center: [-70.63, -33.44], zoom: z }); await new Promise(o => { M.once("idle", o); setTimeout(o, 3500); });
      let n = 0, u = performance.now(), l = [], pintados = 0; const cu = () => pintados++; M.on("render", cu); const fin = u + ms;
      await new Promise(o => { const c = () => { const a = performance.now(); l.push(a - u); u = a; n++; if (a > fin) return o(); M.jumpTo({ center: M.unproject([M.getContainer().clientWidth / 2 + 7, M.getContainer().clientHeight / 2 + 3]) }); v.requestAnimationFrame(c); }; v.requestAnimationFrame(c); });
      M.off("render", cu); l.sort((a, b) => a - b); anota(que + " z" + z, { cps: Math.round(n * 1000 / ms), p95: Math.round(l[Math.floor(l.length * .95)]), peor: Math.round(l[l.length - 1]), dibujo: pintados });
    };
    const visto = (re, si) => M.getStyle().layers.filter(l => re(l)).forEach(l => M.setLayoutProperty(l.id, "visibility", si ? "visible" : "none"));
    const di = (t, x, y, b = 1) => { const e = new v.MouseEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: b, view: v }); (d.elementFromPoint(x, y) || d.body).dispatchEvent(e); }, k1 = M.getCenter().lng; di("mousedown", 700, 300); for (let i = 1; i < 12; i++) { di("mousemove", 700 - i * 12, 300 + i * 3); await espera(16); } di("mouseup", 568, 333, 0); await espera(400); anota("se arrastra con el mouse", Math.abs(M.getCenter().lng - k1) > .0005); anota("foto al abrir", await pide("foto", "rutas/a"));
    for (const z of [12, 14.5, 16, 17.3]) await mover("tal cual", z);
    Fondo.ceder("mapa", false); for (const z of [12, 14.5]) await mover("con el fondo animado", z); Fondo.ceder("mapa", true);
    visto(l => l.type === "symbol", false); await mover("sin letras", 14.5); visto(l => l.type === "symbol", true);
    visto(l => /casing|tunnel|bridge|landuse|landcover/.test(l.id), false); await mover("sin bordes ni suelos", 14.5); visto(l => /casing|tunnel|bridge|landuse|landcover/.test(l.id), true);
    M.setPixelRatio(.66); await mover("menos puntos", 14.5); M.setPixelRatio(v.devicePixelRatio);
    const cerca = async () => { const t = performance.now(); await new Promise(o => { M.once("idle", o); setTimeout(o, 9000); }); return Math.round(performance.now() - t); };
    M.jumpTo({ center: [-70.75, -33.52], zoom: 15 }); anota("un barrio nuevo, por internet (ms)", await cerca()); M.jumpTo({ center: [-70.55, -33.40], zoom: 15 }); anota("otro (ms)", await cerca());
    anota("foto", await pide("foto", "rutas/a"));
  } catch (e) { errores.push("se cayó: " + e.message + " " + String(e.stack).split("\n")[1]); }
  r.errores = errores; await pide("fin", JSON.stringify(r, null, 1));
})();

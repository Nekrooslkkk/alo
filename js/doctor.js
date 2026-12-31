/* ALÓ! · doctor.js — «Revisar Aló!» (0.9.7, pedido de Vicente: un doctor de la app). Recorre lo que suele fallar en TU Aló!, dice en castellano qué
   encontró, y al lado pone el botón que lo arregla. No manda nada a ninguna parte.
   Para sumar una revisión: otra ficha en LISTA. Devuelve { nivel: "bien" | "ojo" | "mal", t: "qué pasa", b: ["Botón", qué hace] }, o null si no aplica. */
"use strict";
const Doctor = (() => {
  const GB = 1073741824, plazo = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("no contestó")), ms))]);
  const bien = t => ({ nivel: "bien", t }), ojo = (t, b) => ({ nivel: "ojo", t, b }), mal = (t, b) => ({ nivel: "mal", t, b });
  const pedir = (r, ms = 8000) => plazo(Matrix.alo("GET", r), ms);
  /* lo último publicado. El servidor solo cambia de versión cuando cambia su programa (en un parche de pantalla, no): «nativo» dice en cuál fue (0.9.14.3) */
  const ficha = () => plazo(fetch("https://nekrooslkkk.github.io/alo/descargas/version.json?t=" + Date.now(), { cache: "no-store" }).then(r => r.json()), 5000).catch(() => null);
  let dueno = false, corriendo = 0, ultimo = [];
  const LISTA = [
    { id: "servidor", n: "Tu servidor", f: async () => {
      if (!Matrix.sesion()) return ojo("Estás viendo los chats de muestra: todavía no entras a un servidor de Aló!.");
      const z = performance.now(); let e; try { e = await pedir("/_alo/estado"); } catch (x) { return mal("No contesta. Mira que el PC esté prendido y con internet.", ["Probar de nuevo", () => revisar()]); }
      const ms = Math.round(performance.now() - z); try { dueno = !!(await pedir("/_alo/yo")).dueno; } catch (x) { dueno = false; }
      const s = e.version !== VERSION && ((await ficha()) || {}).servidor, va = s && (s.nativo || s.version);
      if (va && Actualizar.mayor(va, e.version)) return ojo(`El servidor va en la ${e.version}, y ya salió la ${va}. Se pone al día solo.`, dueno && ["Hacerlo ahora", () => Matrix.alo("POST", "/_alo/actualizar", {})]);
      return ms > 1500 ? ojo(`Contesta, pero lento (${(ms / 1000).toFixed(1)} s). Puede ser el WiFi.`) : bien(`Contesta en ${ms} ms, al día (${VERSION}).`); } },
    { id: "version", n: "Actualizaciones", f: async () => (Actualizar.pendiente() ? ojo("Hay una versión nueva lista.", ["Ponerla", () => Actualizar.aplicar()]) : null) },
    { id: "apps", n: "Tus apps", varios: true, f: async () => {
      if (!Matrix.sesion()) return null; await plazo(Puentes.cargar(), 8000); const d = Puentes.datos(), l = (d && d.puentes) || [];
      const r = l.filter(p => (p.cuentas || []).length || p.estado === "falla").map(p => { const e = Puentes.textoEstado(p), n = (REDES[p.red] || {}).nombre || p.nombre || p.id;
        return Object.assign({ n }, e.cl === "verde" ? bien(e.txt + ".") : e.cl === "ambar" ? ojo(e.txt + ".", Puentes.porRenovar(p.red) ? ["Renovar", () => Puentes.renovar(p.red)] : null) : mal(e.txt + ".", ["Arreglar", () => Puentes.asistente(p.red)])); });
      return r.length ? r : ojo("Todavía no conectas ninguna.", ["Conectar", () => Puentes.abrir({})]); } },
    { id: "chats", n: "Tus chats", f: async () => {
      const l = Object.values(App._S.chats).filter(c => c.con === "matrix"); if (!l.length) return null; const v = l.filter(c => !c.mensajes.length).length;
      return v > 3 && v > l.length * .1 ? ojo(`${v} de ${l.length} todavía sin mensajes. Van llegando solos, y al abrir uno se piden altiro.`) : bien(`${l.length} conversaciones, con sus mensajes.`); } },
    { id: "avisos", n: "Avisos", f: async () => {
      if (window.ALO_CONFIG && ALO_CONFIG.nativo) return bien("Los da el sistema, con Aló! cerrado también."); if (!("Notification" in window)) return ojo("Este navegador no los tiene. En el iPhone, agrega Aló! a la pantalla de inicio.");
      return Notification.permission === "granted" ? bien("Tienen permiso.") : Notification.permission === "denied" ? mal("Están bloqueados: toca el candado al lado de la dirección, y permite las notificaciones.") : ojo("Todavía no les das permiso.", ["Activar", () => Notification.requestPermission().then(() => revisar())]); } },
    { id: "llamar", n: "Micrófono y cámara", f: async () => {
      if (!navigator.mediaDevices) return mal("Aquí no se puede llamar: la dirección tiene que partir con https, o ser localhost."); const l = await navigator.mediaDevices.enumerateDevices().catch(() => []), hay = k => l.some(x => x.kind === k);
      const e = await Promise.all(["microphone", "camera"].map(n => navigator.permissions.query({ name: n }).then(x => x.state, () => "prompt"))); if (e[0] === "denied") return mal("El micrófono está bloqueado para Aló!: permítelo en los ajustes del sitio.");
      return !hay("audioinput") ? ojo("No encuentro un micrófono: puedes escuchar, pero no te van a oír.") : bien(hay("videoinput") ? (e[1] === "denied" ? "Micrófono listo. La cámara está bloqueada." : "Listos para llamar.") : "Micrófono listo. No hay cámara."); } },
    { id: "disco", n: "Espacio", f: async () => {
      if (dueno) try { const d = await pedir("/_alo/disco"); if (d.lleno) return mal("El disco del PC está lleno: los mensajes esperan en memoria. Borra algo grande.", null); if (d.poco) return ojo(`Al PC le quedan ${(d.libre / GB).toFixed(1)} GB.`); if (d.total) return bien(`${Math.round(d.libre / GB)} GB libres en el PC${d.ahorrado > GB ? `, y Aló! te ahorró ${Math.round(d.ahorrado / GB)}` : ""}.`); } catch (e) { /* servidor de antes */ }
      const q = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; return q && q.quota ? (q.usage / q.quota > .9 ? ojo("Queda poco espacio en este equipo para tu música y tus fotos.") : bien("Hay espacio de sobra en este equipo.")) : null; } },
    { id: "cofre", n: "Lo guardado", f: async () => { const r = await pedir("/_alo/cofre").catch(() => null); return !r || r.cifrado === undefined ? null : !r.cifrado ? ojo("Tus mensajes están sin cifrar en el disco.") : r.mensajes && r.medios >= 1 ? bien(r.apps && r.apps.con && !r.apps.sin ? "Tus mensajes, tus fotos y las sesiones de tus apps están cifrados." : "Tus mensajes y tus fotos están cifrados.") : bien(r.mensajes ? `Mensajes cifrados. Tus fotos van en ${Math.floor(r.medios * 100)} %.` : "Aló! está cifrando lo de antes."); } },
    { id: "fluidez", n: "Fluidez", f: async () => {
      if (document.visibilityState !== "visible") return null; let peor = 0, antes = performance.now(); for (let k = 0; k < 24; k++) { if (k === 6 || k === 14) App.pintarLista(); await new Promise(ok => requestAnimationFrame(ok)); const a = performance.now(); if (k > 1) peor = Math.max(peor, a - antes); antes = a; }
      peor = Math.round(peor); const bajo = App._S.prefs.liviano; return peor < 130 ? bien(`Responde al tiro (lo peor, ${peor} ms).`) : ojo(`Se pega un poco (${peor} ms)${bajo ? ", aun con los gráficos bajos. Cierra otros programas" : ""}.`, bajo ? null : ["Bajar los gráficos", () => App.graficos()]); } },
    { id: "bajador", n: "Música y videos", f: async () => { const b = await plazo(Disquera.mirarBajador(), 8000); return !b.puede ? null : b.falla ? mal("yt-dlp no se pudo poner: " + b.falla + ".", b.dueno && ["Reintentar", () => Disquera.activar(() => { })]) : b.listo ? bien("El buscador está listo.") : b.bajando ? ojo("Se está preparando.") : null; } },
    { id: "errores", n: "Errores anotados", f: async () => {
      if (!dueno) return null; const r = await pedir("/_alo/errores"), hoy = r.errores.filter(x => Date.now() - new Date(x.fecha) < 86400000), c = {}; hoy.forEach(x => { const k = String(x.texto).replace(/\d+/g, "#").slice(0, 90); c[k] = (c[k] || 0) + 1; }); const m = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
      return hoy.length ? ojo(`${hoy.length} en las últimas 24 horas. El que más se repite (${m[1]}): «${m[0]}».`, ["Verlos", () => App.abrirRegistro()]) : bien("Ninguno en las últimas 24 horas."); } },
  ];
  const SELLO = { bien: "✓", ojo: "!", mal: "✕" };
  const pintarFila = (r, k) => `<li class="dr-fila n-${r.nivel}" style="--k:${k}"><i class="dr-sello" aria-hidden="true">${SELLO[r.nivel]}</i><div><b>${esc(r.n)}</b><span>${esc(r.t)}</span></div>${r.b ? `<button type="button" class="btn" data-dr="${k}">${esc(r.b[0])}</button>` : ""}</li>`;
  const veredicto = l => { const m = l.filter(r => r.nivel === "mal").length, o = l.filter(r => r.nivel === "ojo").length; return m ? ["mal", m === 1 ? "Hay algo que arreglar" : `Hay ${m} cosas que arreglar`] : o ? ["ojo", o === 1 ? "Casi todo bien: una cosa para mirar" : `Casi todo bien: ${o} cosas para mirar`] : ["bien", "Aló! está sano"]; };
  async function correr(avisar) {
    const l = []; for (const q of LISTA) { let r; if (avisar) avisar(q.n, l); try { r = await q.f(); } catch (e) { r = ojo("No se pudo revisar: " + e.message + "."); } if (r) (Array.isArray(r) ? r : [r]).forEach(x => l.push(Object.assign({ id: q.id, n: q.n }, x))); }
    return (ultimo = l);
  }
  let caja = null;
  async function revisar() {
    const yo = ++corriendo; if (!caja || !caja.isConnected) return;
    const cab = $(".dr-cab", caja), lista = $(".dr-lista", caja); cab.className = "dr-cab n-va"; $("b", cab).textContent = "Revisando…"; $(".dr-otra", caja).disabled = true;
    const l = await correr((n, van) => { if (yo !== corriendo) return; $("small", cab).textContent = n; $(".vista-progreso i", cab).style.width = Math.round(LISTA.findIndex(x => x.n === n) / LISTA.length * 100) + "%"; lista.innerHTML = van.map(pintarFila).join(""); });
    if (yo !== corriendo || !caja.isConnected) return; const [c, t] = veredicto(l); cab.className = "dr-cab n-" + c; $("b", cab).textContent = t; $("small", cab).textContent = `${l.length} revisiones, a las ${new Date().toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}`; lista.innerHTML = l.map(pintarFila).join(""); $(".dr-otra", caja).disabled = false;
    $("#drContar", caja).textContent = dueno ? "Registro de errores" : "Contar un problema";
  }
  const informe = () => ["Aló! " + VERSION + " · " + veredicto(ultimo)[1]].concat(ultimo.map(r => `[${r.nivel}] ${r.n}: ${r.t}`)).join("\n");
  function abrir() {
    Ventanas.abrir({ id: "doctor", titulo: "Revisar Aló!", icono: glifo("g-info", ""), ancho: 540, alto: 600, alCerrar: () => { corriendo++; caja = null; }, contenido: c => {
      caja = c; c.innerHTML = `<div class="v-scroll dr"><div class="dr-cab n-va"><i class="dr-escudo" aria-hidden="true"></i><div role="status"><b>Revisando…</b><small></small><span class="vista-progreso det"><i style="width:0"></i></span></div></div><ul class="dr-lista"></ul>
        <div class="pt-acciones"><button type="button" class="btn-aero dr-otra">Revisar de nuevo</button><button type="button" class="btn" id="drCopiar">Copiar informe</button><button type="button" class="btn" id="drContar">Contar un problema</button></div></div>`;
      c.onclick = async e => {
        const b = e.target.closest("button"); if (!b) return; if (b.classList.contains("dr-otra")) return revisar(); if (b.id === "drContar") return App.reportarError();
        if (b.id === "drCopiar") { try { await navigator.clipboard.writeText(informe()); b.textContent = "✓ Copiado"; } catch (x) { b.textContent = "No se pudo copiar"; } return; }
        if (b.dataset.dr) { const r = ultimo[+b.dataset.dr]; b.disabled = true; try { await r.b[1](); } catch (x) { App.toast({ titulo: r.n, texto: x.message }); } b.disabled = false; }
      }; revisar();
    } });
  }
  return { abrir, correr, informe, _: { LISTA } };
})();

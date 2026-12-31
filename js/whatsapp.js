/* ALÓ! · whatsapp.js — tu WhatsApp, desde Aló! (0.9.13.1, pedido de Vicente: «que diga WhatsApp, y todo lo que cambias desde Aló! cambia en la app de verdad»).
   Nada de copias nuestras: cada vez que abres la ventana se le pregunta a WhatsApp, y cada cambio se lo pide a WhatsApp con la sesión de tu cuenta
   (scripts/puentes-alo/waconnector/alo_ajustes.go). Es lo mismo que hace WhatsApp Web. Si WhatsApp dice que no, vuelve a lo que estaba y te dice por qué. */
"use strict";
const WhatsApp = (() => {
  const RUTA = "/_alo/puentes/whatsapp/v3/alo/ajustes", ID = "whatsapp";
  const QUIEN = [["all", "Todos"], ["contacts", "Mis contactos"], ["none", "Nadie"]];
  const FILAS = [
    ["last", "Última vez", "A qué hora te conectaste. Si la escondes, tampoco ves la de los demás.", QUIEN],
    ["online", "En línea", "Cuando estás conectado ahora.", [["all", "Todos"], ["match_last_seen", "Los mismos que la última vez"]]],
    ["profile", "Tu foto", "", QUIEN],
    ["status", "Tu info", "", QUIEN],
    ["groupadd", "Meterte a grupos", "Los demás te mandan una invitación, y tú decides.", QUIEN]
  ];
  const TEMPORALES = [["0", "Apagado"], ["86400", "24 horas"], ["604800", "7 días"], ["7776000", "90 días"]];
  const puente = () => { const p = Puentes.deRed("wa"); return p && (p.cuentas || []).length ? p : null; };
  const hay = () => !!(Matrix.sesion() && Puentes.hay() && puente());
  let A = null; /* lo que WhatsApp dijo la última vez, mientras la ventana está abierta */

  /* ---------- hablar con WhatsApp ---------- */
  async function pedir(q, cuerpo) {
    const s = Matrix.sesion(); if (!s) throw new Error("Entra primero a tu cuenta de Aló!.");
    let r; try { r = await fetch(s.hs + RUTA + (q ? "?" + new URLSearchParams(q) : ""), { method: q ? "POST" : "GET", headers: Object.assign({ Authorization: "Bearer " + s.token }, cuerpo ? { "Content-Type": "image/jpeg" } : {}), body: cuerpo }); }
    catch (e) { throw new Error("No hay conexión con tu servidor de Aló!."); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 404 || j.errcode === "M_UNRECOGNIZED") throw Object.assign(new Error("Tu servidor todavía tiene el WhatsApp de antes. Se actualiza solo: prueba en unos minutos."), { viejo: true });
    if (!r.ok) throw new Error(humano(j.error || "error " + r.status));
    return A = j;
  }
  /* lo que contesta WhatsApp, en cristiano */
  function humano(t) {
    return /not-authorized|not-allowed|403|forbidden/i.test(t) ? "WhatsApp no lo permitió." : /rate|429|too many/i.test(t) ? "WhatsApp pide esperar un poco antes de cambiar más cosas." : /timed? ?out|deadline/i.test(t) ? "WhatsApp se demoró en contestar. Prueba de nuevo." : /no est[aá] conectado|not logged in/i.test(t) ? "WhatsApp no está conectado en este momento." : String(t).replace(/^La red no contestó: /, "");
  }

  /* ---------- la ventana ---------- */
  function abrir() {
    Ventanas.abrir({ id: ID, titulo: "WhatsApp", icono: icoRed("wa", false), ancho: 520, alto: 680, contenido: c => { c.innerHTML = '<div class="v-scroll wa-aj"><div class="wa-carga"><i></i><i></i><i></i><i></i></div></div>'; cargar($(".wa-aj", c)); } });
  }
  async function cargar(c) {
    try { await pedir(); if (c.isConnected) pintar(c); }
    catch (e) { if (!c.isConnected) return; c.innerHTML = `<p class="nota wa-no">${esc(e.message)}</p><button type="button" class="btn" data-w="otra">Intentar de nuevo</button>`; $("[data-w=otra]", c).onclick = () => { c.innerHTML = '<div class="wa-carga"><i></i><i></i><i></i><i></i></div>'; cargar(c); }; }
  }
  const lista = (ops, v) => (ops.some(([k]) => k === v) ? "" : `<option value="" selected disabled>${v === "contact_blacklist" ? "Mis contactos, excepto…" : v ? "Otra (puesta en el celu)" : "WhatsApp no dijo"}</option>`) + ops.map(([k, t]) => `<option value="${k}"${k === v ? " selected" : ""}>${t}</option>`).join("");
  const fono = n => (n ? "+" + String(n).replace(/^(56)(9)(\d{4})(\d{4})$/, "$1 $2 $3 $4") : "");
  function pintar(c) {
    const p = A.privacidad || {}, b = A.bloqueados || [], top = c.scrollTop, y = puente(), cuenta = y && y.cuentas[0], foto = cuenta && cuenta.profile && cuenta.profile.avatar;
    const fila = (k, t, s, ctl) => `<div class="op-act wa-fila" data-fila="${k}"><div><b>${t}</b>${s ? `<small>${s}</small>` : ""}</div>${ctl}<i class="wa-luz" aria-live="polite"></i></div>`;
    c.innerHTML = `
      <div class="wa-yo"><span class="wa-foto">${icoRed("wa")}</span><div><b>${esc(A.nombre || "Tu WhatsApp")}</b><small>${esc(fono(A.telefono))}</small></div>
        <label class="btn wa-subir" role="button" tabindex="0">Cambiar foto<input type="file" accept="image/*" hidden></label></div>
      <p class="nota">Lo que cambies aquí cambia en tu WhatsApp de verdad, y al revés.</p>
      <form class="wa-perfil" data-fila="nombre"><label class="campo">Tu nombre<input type="text" name="nombre" maxlength="25" value="${esc(A.nombre || "")}" autocomplete="off"></label><label class="campo">Tu info<input type="text" name="info" maxlength="139" value="${esc(A.info || "")}" autocomplete="off"></label><div class="wa-guardar"><button type="submit" class="btn-aero" disabled>Guardar</button><i class="wa-luz" aria-live="polite"></i></div></form>
      <h2 class="sec">Quién ve lo tuyo</h2>
      ${FILAS.map(([k, t, s, ops]) => fila(k, t, s, `<select data-priv="${k}" aria-label="${t}">${lista(ops, p[k])}</select>`)).join("")}
      ${fila("readreceipts", "Checks azules", "Que sepan que leíste. Si los apagas, tampoco ves los de los demás. En los grupos siempre se mandan.", `<input type="checkbox" class="wa-si" data-tilde="readreceipts" data-si="all" data-no="none" aria-label="Checks azules"${p.readreceipts !== "none" ? " checked" : ""}>`)}
      <h2 class="sec">Llamadas y mensajes</h2>
      ${fila("calladd", "Silenciar a desconocidos que llaman", "No suena, pero queda anotada.", `<input type="checkbox" class="wa-si" data-tilde="calladd" data-si="known" data-no="all" aria-label="Silenciar a desconocidos que llaman"${p.calladd === "known" ? " checked" : ""}>`)}
      ${fila("temporales", "Mensajes temporales", "Para los chats nuevos: se borran solos después de ese tiempo.", `<select data-w="temporales" aria-label="Mensajes temporales">${lista(TEMPORALES, A.temporales == null ? "" : String(A.temporales))}</select>`)}
      ${fila("ordenar", "Ordenar como en el celu", "Vuelve a traer qué chats están archivados, fijados y silenciados.", '<button type="button" class="btn" data-w="ordenar">Ordenar</button>')}
      <h2 class="sec">Bloqueados <small>(${b.length})</small></h2>
      ${b.length ? `<div class="cd-equipos">${b.map(x => `<div class="cc-fila"><div class="cc-txt"><b>${esc(x.nombre || fono(x.telefono) || "Alguien")}</b><small>${esc(x.nombre ? fono(x.telefono) : "")}</small></div><button type="button" class="btn" data-soltar="${esc(x.con)}">Desbloquear</button></div>`).join("")}</div>` : '<p class="nota">No tienes a nadie bloqueado.</p>'}
      <h2 class="sec">Si desinstalas WhatsApp</h2>
      <p class="nota">Tus chats que ya están en Aló! <b>se quedan en Aló!</b>. Pero WhatsApp cierra Aló! si tu celu no abre WhatsApp en 14 días: es una regla de ellos.</p>
      <ol class="wa-pasos"><li>Antes de borrarlo, haz su copia: en el celu, WhatsApp ▸ Ajustes ▸ Chats ▸ Copia de seguridad ▸ <b>Guardar</b>.</li><li>Cuando lo instales de nuevo, usa el mismo número y la misma cuenta de Google, y toca <b>Restaurar</b>.</li><li>Conéctalo otra vez a Aló!: siguen los mismos chats, sin repetirse.</li></ol>
      <p class="nota">Lo que te escriban mientras WhatsApp no está instalado queda en Aló!. WhatsApp solo sabe recuperar su propia copia, así que esos mensajes pueden faltar allá.</p><button type="button" class="btn" data-w="exportado">Abrir un chat exportado de WhatsApp</button>
      <h2 class="sec">Solo se cambia en el celu</h2><p class="nota">Tu número, la verificación en dos pasos y la copia de seguridad: WhatsApp no deja tocarlos desde un dispositivo vinculado, ni siquiera en WhatsApp Web.</p>`;
    const v = foto && Matrix.foto(foto, u => { const m = $(".wa-foto", c); if (m && u) m.innerHTML = `<img src="${esc(u)}" alt="">`; }); if (v) $(".wa-foto", c).innerHTML = `<img src="${esc(v)}" alt="">`;
    c.scrollTop = top; conectar(c);
  }
  const luz = (c, k, que) => { const f = $(`[data-fila="${k}"] .wa-luz`, c); if (!f) return; f.className = "wa-luz " + que; if (que === "si") setTimeout(() => { if (f.className === "wa-luz si") f.className = "wa-luz"; }, 2600); };
  /* cambia uno: la luz gira, y queda verde cuando WhatsApp confirmó. Si no, vuelve como estaba */
  async function cambiar(c, k, q, cuerpo) {
    luz(c, k, "va"); $$("select,input,button", c).forEach(x => { x.disabled = true; }); let mal = null;
    try { await pedir(q, cuerpo); } catch (e) { mal = e; }
    if (!c.isConnected) return; pintar(c); luz(c, k, mal ? "no" : "si"); if (mal) App.toast({ titulo: "No se cambió", texto: mal.message, red: "wa" }); return !mal;
  }
  function conectar(c) {
    const f = $(".wa-perfil", c), g = $("[type=submit]", f), distinto = () => f.nombre.value.trim() !== (A.nombre || "") || f.info.value.trim() !== (A.info || "");
    f.oninput = () => { g.disabled = !distinto() || !f.nombre.value.trim(); };
    f.onsubmit = async e => { e.preventDefault(); const n = f.nombre.value.trim(), i = f.info.value.trim(), eraI = A.info || ""; if (n !== (A.nombre || "") && !(await cambiar(c, "nombre", { que: "nombre", valor: n }))) return; if (i !== eraI) await cambiar(c, "nombre", { que: "info", valor: i }); };
    c.onchange = e => {
      const x = e.target; if (x.dataset.priv) return cambiar(c, x.dataset.priv, { que: "privacidad", cual: x.dataset.priv, valor: x.value });
      if (x.dataset.tilde) return cambiar(c, x.dataset.tilde, { que: "privacidad", cual: x.dataset.tilde, valor: x.checked ? x.dataset.si : x.dataset.no });
      if (x.dataset.w === "temporales") return cambiar(c, "temporales", { que: "temporales", valor: x.value });
      if (x.type === "file" && x.files[0]) return cuadrada(x.files[0]).then(b => cambiar(c, "nombre", { que: "foto" }, b)).then(ok => { if (ok) App.toast({ titulo: "Tu foto", texto: "Lista en tu WhatsApp.", red: "wa" }); }, er => App.toast({ titulo: "Tu foto", texto: er.message }));
    };
    c.onclick = async e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.soltar) return cambiar(c, "bloqueados", { que: "desbloquear", valor: b.dataset.soltar });
      if (b.dataset.w === "exportado") return Copias.abrir();
      if (b.dataset.w === "ordenar") { luz(c, "ordenar", "va"); await App.ordenarComoElCelu(true); luz(c, "ordenar", "si"); }
    };
    $(".wa-subir", c).onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("input", e.currentTarget).click(); } };
  }
  /* WhatsApp quiere la foto cuadrada, de 640 como máximo */
  async function cuadrada(archivo) {
    const u = URL.createObjectURL(archivo);
    try {
      const i = await new Promise((ok, no) => { const x = new Image(); x.onload = () => ok(x); x.onerror = () => no(new Error("No se pudo leer esa imagen.")); x.src = u; });
      const l = Math.min(i.naturalWidth, i.naturalHeight), t = Math.min(640, l), k = document.createElement("canvas"); k.width = k.height = t; const x = k.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, t, t); x.imageSmoothingQuality = "high";
      x.drawImage(i, (i.naturalWidth - l) / 2, (i.naturalHeight - l) / 2, l, l, 0, 0, t, t); return await new Promise((ok, no) => k.toBlob(b => (b ? ok(b) : no(new Error("No se pudo armar la foto."))), "image/jpeg", .9));
    } finally { URL.revokeObjectURL(u); }
  }
  return { hay, abrir, _pedir: pedir };
})();

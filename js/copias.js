/* ALÓ! · copias.js — tus copias, con la cara de Aló! (0.9.13.1, pedido de Vicente: la de Instagram «se pide al correo… crear la UI, pero usando lo que pide Instagram»).
   La copia de Instagram la hace Instagram: se pide en su página oficial y llega un correo con el enlace. Aló! te lleva, está atento al correo, y abre lo que te llegó:
   todos tus mensajes, fotos y audios, con buscador. También abre los chats exportados de WhatsApp (WhatsApp ▸ un chat ▸ Exportar chat).
   Privado de verdad: el archivo se lee AQUÍ, de a pedacitos, sin subirlo a ninguna parte ni cargarlo entero en la memoria. Pesa lo que pese, abre igual. */
"use strict";
/* ---------- leer un ZIP por partes, sin bibliotecas (con Zip64, para los de varios GB) ---------- */
const Zip = (() => {
  const TOPE = 300 << 20; /* un solo texto de más de 300 MB no es un chat: es una trampa */
  async function abrir(archivo) {
    const T = archivo.size, leer = async (a, b) => new DataView(await archivo.slice(a, b).arrayBuffer()), cola = Math.min(T, 65557 + 20), f = await leer(T - cola, T); let e = -1;
    for (let i = f.byteLength - 22; i >= 0; i--) if (f.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error("Ese archivo no es un ZIP completo. Si se cortó la descarga, bájalo de nuevo.");
    let n = f.getUint16(e + 10, true), largo = f.getUint32(e + 12, true), en = f.getUint32(e + 16, true);
    if ((n === 0xffff || largo === 0xffffffff || en === 0xffffffff) && e >= 20 && f.getUint32(e - 20, true) === 0x07064b50) { const o = Number(f.getBigUint64(e - 12, true)), z = await leer(o, o + 56); if (z.getUint32(0, true) !== 0x06064b50) throw new Error("El ZIP viene dañado."); n = Number(z.getBigUint64(32, true)); largo = Number(z.getBigUint64(40, true)); en = Number(z.getBigUint64(48, true)); }
    if (en + largo > T) throw new Error("El ZIP está incompleto. Bájalo de nuevo.");
    const d = await leer(en, en + largo), l = new Map(), utf = new TextDecoder(); let p = 0;
    while (p + 46 <= d.byteLength && d.getUint32(p, true) === 0x02014b50) {
      const como = d.getUint16(p + 10, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true); let c = d.getUint32(p + 20, true), u = d.getUint32(p + 24, true), o = d.getUint32(p + 42, true);
      const nombre = utf.decode(new Uint8Array(d.buffer, p + 46, nl)); let x = p + 46 + nl; const fin = x + xl;
      while (x + 4 <= fin) { const id = d.getUint16(x, true), t = d.getUint16(x + 2, true); if (id === 1) { let q = x + 4; if (u === 0xffffffff) { u = Number(d.getBigUint64(q, true)); q += 8; } if (c === 0xffffffff) { c = Number(d.getBigUint64(q, true)); q += 8; } if (o === 0xffffffff) o = Number(d.getBigUint64(q, true)); } x += 4 + t; }
      if (!nombre.endsWith("/")) l.set(nombre, { nombre, como, c, u, o }); p = fin + cl;
    }
    /* uno de adentro, recién cuando se necesita */
    const blob = async (nombre, tipo = "") => {
      const q = l.get(nombre); if (!q) return null; const h = await leer(q.o, q.o + 30); if (h.getUint32(0, true) !== 0x04034b50) throw new Error("El ZIP viene dañado."); const a = q.o + 30 + h.getUint16(26, true) + h.getUint16(28, true), s = archivo.slice(a, a + q.c);
      if (q.como === 0) return new Blob([s], { type: tipo }); if (q.como !== 8) throw new Error("Ese ZIP usa una compresión que no conozco."); const b = await new Response(s.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob(); return tipo ? b.slice(0, b.size, tipo) : b;
    };
    return { nombres: [...l.keys()], tiene: x => l.has(x), blob, texto: async x => { if ((l.get(x) || {}).u > TOPE) throw new Error("Ese archivo es demasiado grande."); const b = await blob(x); return b ? b.text() : ""; } };
  }
  return { abrir };
})();

const Copias = (() => {
  const PAGINA = "https://accountscenter.instagram.com/info_and_permissions/dyi/", TIPO = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", heic: "image/heic", mp4: "video/mp4", mov: "video/quicktime", m4a: "audio/mp4", aac: "audio/aac", mp3: "audio/mpeg", opus: "audio/ogg", ogg: "audio/ogg", wav: "audio/wav" };
  const tipoDe = n => TIPO[(n.split(".").pop() || "").toLowerCase()] || "", clase = n => tipoDe(n).split("/")[0];
  let C = null; /* la copia abierta: { red, zips, chats: [{ titulo, archivos, cuando, n, msj }], yo } */

  /* ---------- Instagram: sus JSON vienen con las tildes y los emojis rotos (cada byte como si fuera una letra) ---------- */
  const sano = t => { t = String(t || ""); if (!/[\u0080-\u00ff]/.test(t) || /[\u0100-\uffff]/.test(t)) return t; try { return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(t, c => c.charCodeAt(0))); } catch (e) { return t; } };
  const deIg = m => ({ de: sano(m.sender_name), t: m.timestamp_ms, texto: sano(m.content), medios: [].concat(m.photos || [], m.videos || [], m.audio_files || []).map(x => x.uri).filter(Boolean), enlace: m.share && m.share.link || "", sobre: m.share ? sano(m.share.share_text || "") : "", reac: (m.reactions || []).map(r => sano(r.reaction)), llamada: m.call_duration != null ? m.call_duration : null });
  async function leerIg(zips) {
    const g = new Map(); zips.forEach(z => z.nombres.forEach(n => { const m = /(?:^|\/)messages\/(inbox|message_requests|broadcast|archived_threads)\/([^/]+)\/message_(\d+)\.json$/.exec(n); if (!m) return; const k = m[1] + "/" + m[2]; if (!g.has(k)) g.set(k, { archivos: [], pedido: m[1] === "message_requests" }); g.get(k).archivos.push([z, n, +m[3]]); }));
    if (!g.size) { if (zips.some(z => z.nombres.some(n => /messages\/inbox\/.+\/message_\d+\.html$/.test(n)))) throw new Error("Esta copia viene en HTML. Pídela de nuevo eligiendo el formato JSON: es el que Aló! sabe abrir con buscador."); return null; }
    return [...g.values()];
  }
  /* cuántas veces sale cada nombre: el que está en todos los chats eres tú */
  async function abrirChat(ch) {
    if (ch.msj) return ch; const l = []; ch.archivos.sort((a, b) => a[2] - b[2]);
    if (C.red === "wa") l.push(...leerWa(await ch.archivos[0][0].texto(ch.archivos[0][1])));
    else for (const [z, n] of ch.archivos) { const j = JSON.parse(await z.texto(n)); if (!ch.gente) { ch.gente = (j.participants || []).map(p => sano(p.name)); ch.titulo = sano(j.title) || ch.gente.join(", ") || "Chat"; } (j.messages || []).forEach(m => l.push(deIg(m))); }
    ch.msj = l.sort((a, b) => a.t - b.t); ch.cuando = l.length ? l[l.length - 1].t : 0; ch.n = l.length; return ch;
  }

  /* ---------- WhatsApp: «Exportar chat» es un texto. En Android «31/12/26, 10:15 - Ana: hola»; en iPhone «[31-12-26, 10:15:32] Ana: hola» ---------- */
  const LINEA = /^\u200e?\[?(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])?\.?\s?m?\.?\]?\s*(?:-\s+)?(.*)$/i;
  function leerWa(texto) {
    const l = [], filas = texto.replace(/\r/g, "").split("\n"); let medio = false; /* ¿mes primero? solo si algún segundo número pasa de 12 */
    for (const f of filas) { const m = LINEA.exec(f); if (m && +m[2] > 12) { medio = true; break; } }
    for (const f of filas) {
      const m = LINEA.exec(f); if (!m) { if (l.length) l[l.length - 1].texto += "\n" + f.replace(/\u200e/g, ""); continue; }
      let a = +m[1], b = +m[2], c = +m[3], h = +m[4]; if (m[7]) h = h % 12 + (/p/i.test(m[7]) ? 12 : 0); let an, me, di; if (a > 31) { an = a; me = b; di = c; } else { an = c < 100 ? 2000 + c : c; [di, me] = medio ? [b, a] : [a, b]; }
      const r = m[8].replace(/\u200e/g, ""), q = /^([^:]{1,60}): ([\s\S]*)$/.exec(r), t = q ? q[2] : r, ad = /^(?:<(?:adjunto|attached): )?([^<>\n]+?\.(?:jpe?g|png|webp|gif|mp4|mov|opus|ogg|m4a|aac|mp3|pdf|vcf))(?:>| \((?:archivo adjunto|file attached)\))/i.exec(t);
      l.push({ de: q ? q[1] : "", t: new Date(an, me - 1, di, h, +m[5], +(m[6] || 0)).getTime(), texto: ad ? t.slice(ad[0].length).trim() : t, medios: ad ? [ad[1]] : [], enlace: "", sobre: "", reac: [], llamada: null, sistema: !q });
    }
    return l;
  }
  function leerWaZip(zips) { const l = []; zips.forEach(z => z.nombres.filter(n => /\.txt$/i.test(n) && !n.includes("/")).forEach(n => l.push({ archivos: [[z, n, 1]], titulo: n.replace(/\.txt$/i, "").replace(/^(Chat de WhatsApp con|WhatsApp Chat with|_chat)\s*/i, "") || "Chat de WhatsApp" }))); return l.length ? l : null; }

  /* ---------- abrir lo que llegó (uno o varios ZIP: Instagram los parte cuando pesan) ---------- */
  async function abrirArchivos(archivos, avisa) {
    const zips = []; for (const a of archivos) { if (/\.txt$/i.test(a.name)) { const t = await a.text(); zips.push({ nombres: [a.name], tiene: () => false, texto: async () => t, blob: async () => null }); } else zips.push(await Zip.abrir(a)); }
    let l = await leerIg(zips), r = "ig"; if (!l) { l = leerWaZip(zips); r = "wa"; } if (!l) throw new Error("Ahí no hay mensajes. ¿Es la copia de Instagram en JSON, o un chat exportado de WhatsApp?");
    C = { red: r, zips, chats: l, yo: "" }; const veces = new Map(); let i = 0, ultimo = 0;
    for (const ch of l) { try { await abrirChat(ch); } catch (e) { ch.falla = true; ch.titulo = ch.titulo || "No se pudo leer"; ch.msj = []; } new Set(ch.msj.map(m => m.de).filter(Boolean)).forEach(n => veces.set(n, (veces.get(n) || 0) + 1)); if (performance.now() - ultimo > 60) { avisa(++i / l.length); await new Promise(ok => setTimeout(ok)); ultimo = performance.now(); } else i++; }
    C.yo = l.length > 1 ? ([...veces].sort((a, b) => b[1] - a[1])[0] || [""])[0] : ""; l.sort((a, b) => (b.cuando || 0) - (a.cuando || 0)); return C;
  }
  const medio = async (n, tipo) => { for (const z of C.zips) { const k = z.tiene(n) ? n : z.nombres.find(x => x.endsWith("/" + n) || n.endsWith(x)); if (k) return z.blob(k, tipo); } return null; };

  /* ---------- la ventana ---------- */
  const dias = t => new Date(t).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" }), hora = t => new Date(t).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), limpiar = c => { (c._url || []).forEach(u => URL.revokeObjectURL(u)); c._url = []; };
  function abrir() { Ventanas.abrir({ id: "copias", titulo: "Tus copias", icono: glifo("g-restaurar", ""), ancho: 820, alto: 660, clase: "v-copias", contenido: c => { c.innerHTML = '<div class="cpy"></div>'; portada($(".cpy", c)); }, alCerrar: () => { const c = $(".cpy"); if (c) limpiar(c); C = null; } }); }
  /* el correo de Instagram, si tienes ese correo en Aló! */
  function elCorreo() {
    const S = App._S; let m = null; Object.values(S.chats).forEach(ch => { if (ch.red !== "mail") return; ch.mensajes.forEach(x => { const de = ((S.contactos[ch.contacto] || {}).correo || (S.contactos[ch.contacto] || {}).usuario || "") + " " + (x.asunto || "") + " " + String(x.texto || "").slice(0, 400); if (/instagram/i.test(de) && /(information|informaci[oó]n).{0,40}(ready|lista|disponible|descarg|download)|descarga(r)? tu informaci/i.test(de) && x.t > Date.now() - 4 * 864e5 && (!m || x.t > m.t)) m = { ch, t: x.t }; }); }); return m;
  }
  function portada(c) {
    limpiar(c); const m = elCorreo(), pedida = Almacen.leer("copiaIg", 0), paso = m ? 3 : pedida && Date.now() - pedida < 15 * 864e5 ? 2 : 1;
    const p = (n, t, s, b) => `<li class="${paso === n ? "va" : paso > n ? "listo" : ""}"><i>${paso > n ? "✓" : n}</i><div><b>${t}</b><small>${s}</small></div>${b || ""}</li>`;
    c.innerHTML = `<div class="v-scroll cpy-portada"><h2 class="sec">${icoRed("ig", false)} Tu copia de Instagram</h2><p class="nota">La hace Instagram, con todo lo tuyo: mensajes, fotos, audios y publicaciones. Sirve aunque desinstales la app.</p>
      <ol class="cpy-pasos">${p(1, "Pídela en Instagram", "Elige tu cuenta ▸ Exportar al dispositivo. Pon <b>Todo el tiempo</b> y formato <b>JSON</b>.", `<button type="button" class="${paso === 1 ? "btn-aero" : "btn"}" data-c="pedir">${pedida ? "Abrir otra vez" : "Pedir mi copia"}</button>`)}
      ${p(2, "Espera el correo", pedida ? "La pediste el " + dias(pedida) + ". Instagram avisa por correo: puede ser en minutos o demorar días." : "Instagram te escribe cuando está lista.", m ? "" : '<button type="button" class="btn" data-c="correo">Ver mi correo</button>')}
      ${p(3, "Ábrela aquí", m ? "¡Llegó! Baja el archivo desde el correo y ábrelo." : "Si viene en varias partes, elígelas todas juntas. No se sube a ninguna parte.", `${m ? '<button type="button" class="btn-aero" data-c="llego">Ver el correo</button>' : ""}<label class="${m ? "btn" : paso === 3 ? "btn-aero" : "btn"}" role="button" tabindex="0">Abrir el archivo<input type="file" accept=".zip,.txt,application/zip" multiple hidden></label>`)}</ol>
      <h2 class="sec">${icoRed("wa", false)} Un chat de WhatsApp</h2><p class="nota">En el celu: el chat ▸ ⋮ ▸ Más ▸ <b>Exportar chat</b>. Guarda el archivo y ábrelo aquí mismo con «Abrir el archivo».</p><p class="nota cpy-res" role="status"></p></div>`;
    c.onclick = e => { const b = e.target.closest("[data-c]"); if (!b) return; if (b.dataset.c === "pedir") { Almacen.escribir("copiaIg", Date.now()); window.open(PAGINA, "_blank", "noopener"); setTimeout(() => { if (c.isConnected && $(".cpy-portada", c)) portada(c); }, 800); } else if (b.dataset.c === "correo") { Ventanas.cerrar("copias"); App.irA("chats", "mail"); } else if (b.dataset.c === "llego") { const x = elCorreo(); if (x) { Ventanas.cerrar("copias"); App.abrirChat(x.ch.id); } } };
    $("label input", c).onchange = e => { if (e.target.files.length) cargar(c, [...e.target.files]); }; const lb = $("label", c); lb.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("input", lb).click(); } };
    c.ondragover = e => { e.preventDefault(); }; c.ondrop = e => { e.preventDefault(); const f = [...e.dataTransfer.files]; if (f.length) cargar(c, f); };
  }
  async function cargar(c, archivos) {
    const r = $(".cpy-res", c); r.innerHTML = '<span class="cpy-barra"><i></i></span>'; const i = $(".cpy-barra i", r);
    try { await abrirArchivos(archivos, f => { i.style.transform = `scaleX(${f})`; }); if (c.isConnected) lista(c); } catch (e) { if (c.isConnected) r.textContent = e.message || "No se pudo abrir."; }
  }
  function lista(c) {
    c.innerHTML = `<div class="cpy-dos"><aside><div class="cpy-busca"><button type="button" class="btn" data-c="volver" aria-label="Volver">‹</button><input type="search" placeholder="Buscar en ${C.chats.length} ${C.chats.length === 1 ? "chat" : "chats"}" aria-label="Buscar en tu copia"></div><div class="cpy-lista"></div></aside><section class="cpy-chat"><p class="nota cpy-vacio">Elige un chat</p></section></div>`;
    const l = $(".cpy-lista", c), q = $("input", c); let turno = 0;
    const pinta = (hay, t) => { l.innerHTML = hay.slice(0, 400).map(([k, m]) => { const x = C.chats[k], u = m || x.msj[x.msj.length - 1]; return `<button type="button" data-k="${k}"${m ? ` data-m="${x.msj.indexOf(m)}"` : ""}><b>${esc(x.titulo || "Chat")}</b><time>${u ? dias(u.t) : ""}</time><small>${u ? esc((u.texto || (u.medios.length ? "📎" : u.enlace ? "🔗" : "")).slice(0, 90)) : ""}</small></button>`; }).join("") || `<p class="nota">Nada con «${esc(t)}».</p>`; };
    pinta(C.chats.map((x, k) => [k, null]));
    q.oninput = () => { const t = norm(q.value.trim()), n = ++turno; if (t.length < 2) return pinta(C.chats.map((x, k) => [k, null])); setTimeout(() => { if (n !== turno) return; const hay = []; C.chats.forEach((x, k) => { if (norm(x.titulo).includes(t)) hay.push([k, null]); let m = 0; for (let i = x.msj.length - 1; i >= 0 && m < 4 && hay.length < 400; i--) if (x.msj[i].texto && norm(x.msj[i].texto).includes(t)) { hay.push([k, x.msj[i]]); m++; } }); pinta(hay, q.value.trim()); }, 160); };
    c.onclick = e => { const b = e.target.closest("[data-c=volver]"), k = e.target.closest("[data-k]"); if (b) return b.classList.contains("cpy-atras") ? $(".cpy-dos", c).classList.remove("viendo") : portada(c); if (k) { $$("[data-k]", l).forEach(x => x.classList.toggle("act", x === k)); chat(c, C.chats[k.dataset.k], k.dataset.m == null ? -1 : +k.dataset.m); } };
  }
  const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  function chat(c, ch, marca) {
    limpiar(c); const s = $(".cpy-chat", c), T = ch.msj.length; $(".cpy-dos", c).classList.add("viendo"); let a = Math.max(0, (marca >= 0 ? marca + 40 : T) - 160), b = marca >= 0 ? Math.min(T, marca + 40) : T; const varios = new Set(ch.msj.slice(-400).map(m => m.de)).size > 2;
    s.innerHTML = `<header><button type="button" class="btn cpy-atras" data-c="volver" aria-label="Volver">‹</button><b>${esc(ch.titulo)}</b><small>${T.toLocaleString("es-CL")} mensajes${T ? " · " + dias(ch.msj[0].t) + " – " + dias(ch.msj[T - 1].t) : ""}</small></header><div class="cpy-msj"></div>`; const z = $(".cpy-msj", s);
    const uno = (m, i) => { const ant = ch.msj[i - 1], dia = !ant || dias(ant.t) !== dias(m.t), yo = C.yo && m.de === C.yo; return `${dia ? `<div class="cpy-dia">${dias(m.t)}</div>` : ""}<div class="cpy-m${yo ? " yo" : ""}${m.sistema ? " sis" : ""}${i === marca ? " marca" : ""}" data-i="${i}">${!yo && (varios || !C.yo) && !m.sistema && (dia || ant.de !== m.de) ? `<b>${esc(m.de)}</b>` : ""}${m.medios.map(u => `<span class="cpy-medio" data-u="${esc(u)}" data-t="${clase(u)}"></span>`).join("")}${m.texto ? `<span>${esc(m.texto)}</span>` : ""}${m.enlace ? `<a href="${esc(/^https?:/.test(m.enlace) ? m.enlace : "#")}" target="_blank" rel="noopener noreferrer">${esc((m.sobre || m.enlace).slice(0, 140))}</a>` : ""}${m.llamada != null ? `<span>📞 ${m.llamada ? Math.max(1, Math.round(m.llamada / 60)) + " min" : "Sin contestar"}</span>` : ""}<time>${hora(m.t)}</time>${m.reac.length ? `<i class="cpy-r">${esc([...new Set(m.reac)].join(""))}</i>` : ""}</div>`; };
    const pon = () => { z.innerHTML = (a > 0 ? '<button type="button" class="btn cpy-mas" data-v="a">Más antiguos</button>' : "") + ch.msj.slice(a, b).map((m, i) => uno(m, a + i)).join("") + (b < T ? '<button type="button" class="btn cpy-mas" data-v="b">Más nuevos</button>' : ""); ver.disconnect(); $$(".cpy-medio", z).forEach(x => ver.observe(x)); };
    /* las fotos se sacan del ZIP cuando se van a ver */
    const ver = new IntersectionObserver(l => l.forEach(async x => { if (!x.isIntersecting) return; const e = x.target, n = e.dataset.u; ver.unobserve(e); const f = await medio(n, tipoDe(n)).catch(() => null); if (!e.isConnected) return; if (!f) { e.textContent = "📎 No venía en la copia"; return; } const u = URL.createObjectURL(f); c._url.push(u); e.innerHTML = e.dataset.t === "image" ? `<img src="${u}" alt="Foto">` : e.dataset.t === "video" ? `<video src="${u}" controls preload="metadata"></video>` : e.dataset.t === "audio" ? `<audio src="${u}" controls></audio>` : `<a href="${u}" download="${esc(n.split("/").pop())}">📎 ${esc(n.split("/").pop())}</a>`; }), { root: z, rootMargin: "400px" });
    pon(); if (marca >= 0) { const m = $(`[data-i="${marca}"]`, z); if (m) m.scrollIntoView({ block: "center" }); } else z.scrollTop = z.scrollHeight;
    z.onclick = e => { const v = e.target.closest("[data-v]"), im = e.target.closest(".cpy-medio img"); if (im && window.Visor && Visor.abrir) return; if (!v) return; if (v.dataset.v === "a") { const h = z.scrollHeight - z.scrollTop; a = Math.max(0, a - 200); pon(); z.scrollTop = z.scrollHeight - h; } else { const t = z.scrollTop; b = Math.min(T, b + 200); pon(); z.scrollTop = t; } };
  }
  return { abrir, _abrirArchivos: abrirArchivos, _leerWa: leerWa, _sano: sano, _C: () => C };
})();

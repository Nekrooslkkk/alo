/* ALÓ! · disquera.js — la Disquera (0.9.6, pedido de Vicente: «música: descargar si se puede, o integrarla mejor»). Discos completos que sus autores
   publicaron con licencia Creative Commons en los netlabels de Internet Archive: se escuchan y se bajan a tu biblioteca con un toque, gratis y legal.
   Nada de sacarle el audio a YouTube o a Spotify: eso lo prohíben y te puede costar la cuenta. */
"use strict";
const Disquera = (() => {
  const GEN = ["rock", "electronic", "ambient", "jazz", "punk", "folk", "hip hop", "cumbia", "metal", "experimental", "chile", "lo-fi"], DE = '(collection:netlabels OR collection:opensource_audio)';
  let api = null, S = { q: "", gen: "rock", l: null, disco: null, bajando: new Map() }, caja = null, turno = 0, prueba = null;
  const uno = x => String(Array.isArray(x) ? x[0] : x || ""), pedir = async u => { const c = new AbortController(), t = setTimeout(() => c.abort(), 14000); try { const r = await fetch(u, { signal: c.signal, referrerPolicy: "no-referrer" }); if (!r.ok) throw new Error("La disquera no contesta (" + r.status + ")"); return await r.json(); } catch (e) { throw e.name === "AbortError" || e instanceof TypeError ? new Error("No hay internet, o la disquera no contesta ahora.") : e; } finally { clearTimeout(t); } };
  const foto = id => "https://archive.org/services/img/" + encodeURIComponent(id), LIC = u => { const m = /licenses\/([a-z-]+)\//.exec(u || ""); return /publicdomain|zero/.test(u || "") ? "Dominio público" : m ? "CC " + m[1].toUpperCase() : "Creative Commons"; };
  async function buscar() {
    const n = ++turno, t = (S.q || S.gen).replace(/[^\p{L}\p{N} -]/gu, " ").trim(), campo = S.q ? `(title:(${t}) OR creator:(${t}) OR subject:(${t}))` : `subject:("${t}")`; S.l = null; S.disco = null; pintar();
    try { const r = await pedir("https://archive.org/advancedsearch.php?output=json&rows=30&sort[]=downloads+desc&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=year&fl[]=licenseurl&q=" + encodeURIComponent(`${campo} AND mediatype:audio AND licenseurl:*creativecommons* AND ${DE}`)); if (n !== turno) return; S.l = r.response.docs.map(d => ({ id: d.identifier, titulo: uno(d.title), artista: uno(d.creator) || "Varios", anio: uno(d.year), lic: LIC(uno(d.licenseurl)) })); S.falla = ""; }
    catch (e) { if (n !== turno) return; S.l = []; S.falla = e.message; } pintar();
  }
  async function abrirDisco(id) {
    const n = ++turno, d = (S.l || []).find(x => x.id === id) || { id }; S.disco = Object.assign({}, d, { temas: null }); pintar();
    try { const m = await pedir("https://archive.org/metadata/" + encodeURIComponent(id)); if (n !== turno) return; const md = m.metadata || {}, f = (m.files || []).filter(x => /\.(mp3|ogg)$/i.test(x.name) && !/_64kb\.mp3$/i.test(x.name)), mp3 = f.filter(x => /\.mp3$/i.test(x.name));
      S.disco.temas = (mp3.length ? mp3 : f).slice(0, 60).map(x => ({ archivo: x.name.split("/").pop(), url: "https://archive.org/download/" + encodeURIComponent(id) + "/" + x.name.split("/").map(encodeURIComponent).join("/"), titulo: uno(x.title).replace(/^\d+[.\s-]+/, "") || x.name.replace(/\.\w+$/, "").replace(/_/g, " "), artista: uno(x.artist) || uno(x.creator) || d.artista || uno(md.creator), album: uno(x.album) || uno(md.title), seg: String(x.length || "").includes(":") ? x.length.split(":").reduce((a, y) => a * 60 + +y, 0) : +x.length || 0, tam: +x.size || 0 })); S.disco.lic = LIC(uno(md.licenseurl)); S.disco.titulo = S.disco.titulo || uno(md.title); }
    catch (e) { if (n !== turno) return; S.disco.falla = e.message; S.disco.temas = []; } pintar();
  }
  function callar() { if (prueba) { prueba.pause(); prueba = null; } }
  function probar(t, b) { const ya = prueba && prueba._u === t.url; callar(); if (caja) $$("[data-dq-oir]", caja).forEach(x => { x.textContent = "▶"; }); if (ya) return; Reproductor.callar(true); prueba = new Audio(t.url); prueba._u = t.url; prueba.volume = api.volumen(); prueba.onended = prueba.onerror = () => { callar(); Reproductor.callar(false); if (b.isConnected) b.textContent = "▶"; }; prueba.play().catch(() => {}); b.textContent = "❚❚"; }
  async function bajar(t) {
    if (S.bajando.has(t.url)) return; S.bajando.set(t.url, 0); pintar();
    try {
      const r = await fetch(t.url, { referrerPolicy: "no-referrer" }); if (!r.ok) throw new Error("contestó " + r.status); const total = +r.headers.get("content-length") || t.tam, l = r.body.getReader(), p = []; let h = 0;
      for (;;) { const { done, value } = await l.read(); if (done) break; p.push(value); h += value.length; const a = total ? h / total : 0; if (a - S.bajando.get(t.url) > .04) { S.bajando.set(t.url, a); const i = caja && $(`[data-dq-av="${CSS.escape(t.url)}"] i`, caja); if (i) i.style.width = a * 100 + "%"; } }
      await api.agregar(new File(p, t.archivo, { type: /\.ogg$/i.test(t.archivo) ? "audio/ogg" : "audio/mpeg" }), { titulo: t.titulo, artista: t.artista, album: t.album });
    } catch (e) { api.avisar("Disquera", "No se pudo bajar «" + t.titulo + "»: " + e.message); } finally { S.bajando.delete(t.url); pintar(); }
  }
  function pintar() {
    if (!caja || !caja.isConnected) return; const d = S.disco, espera = '<div class="dq-espera"><span class="vista-progreso lenta"><i></i></span></div>';
    if (d) {
      const t = d.temas; caja.innerHTML = `<div class="dq"><button type="button" class="btn dq-atras" data-dq="atras">‹ La Disquera</button><div class="dq-cab"><span class="dq-funda grande"><img src="${foto(d.id)}" alt="" referrerpolicy="no-referrer"></span><div><h3>${esc(d.titulo || "Disco")}</h3><p>${esc(d.artista || "")}${d.anio ? " · " + esc(d.anio) : ""}</p><small>${esc(d.lic || "")} · lo publicaron sus autores para que lo compartas</small>${t && t.length ? `<div class="pt-acciones"><button type="button" class="btn-aero" data-dq="todo">⬇ Bajar el disco (${t.length})</button><a class="btn" target="_blank" rel="noopener" href="https://archive.org/details/${encodeURIComponent(d.id)}">Ver su página</a></div>` : ""}</div></div>
        ${!t ? espera : t.length ? `<ol class="dq-temas">${t.map((x, i) => { const ya = api.tengo(x.archivo, x.tam), b = S.bajando.has(x.url); return `<li><button type="button" class="wmp-b" data-dq-oir="${i}" aria-label="Escuchar ${esc(x.titulo)}">${prueba && prueba._u === x.url ? "❚❚" : "▶"}</button><span><b>${esc(x.titulo)}</b><small>${esc(x.artista || "")}</small></span><em>${x.seg ? Musica.formatearTiempo(x.seg) : ""}</em>${b ? `<span class="vista-progreso det" data-dq-av="${esc(x.url)}"><i style="width:${S.bajando.get(x.url) * 100}%"></i></span>` : ya ? '<span class="dq-ya">✓ La tienes</span>' : `<button type="button" class="btn" data-dq-bajar="${i}">⬇ Agregar</button>`}</li>`; }).join("")}</ol>` : `<p class="nota">${esc(d.falla || "Este disco no trae canciones que se puedan escuchar aquí.")}</p>`}</div>`;
    } else caja.innerHTML = `<div class="dq"><div class="dq-tit"><h3>La Disquera</h3><small>Discos que sus autores regalan. Bájalos a tu biblioteca: son tuyos.</small></div><form class="dq-buscar"><input type="search" placeholder="Artista, disco o estilo" aria-label="Buscar en la Disquera" value="${esc(S.q)}"><button type="submit" class="btn-aero">Buscar</button></form><div class="dq-gen">${GEN.map(g => `<button type="button" data-dq-gen="${g}" aria-pressed="${!S.q && S.gen === g}">${g}</button>`).join("")}</div>
      ${!S.l ? espera : S.l.length ? `<div class="dq-discos">${S.l.map(x => `<button type="button" data-dq-disco="${esc(x.id)}"><span class="dq-funda"><img src="${foto(x.id)}" alt="" loading="lazy" referrerpolicy="no-referrer"></span><b>${esc(x.titulo)}</b><small>${esc(x.artista)}</small></button>`).join("")}</div>` : `<p class="nota">${esc(S.falla || "No encontré discos así. Prueba con otro estilo, o en inglés.")}</p>`}</div>`;
  }
  function montar(w) {
    caja = w; w.onclick = e => { const b = e.target.closest("button"); if (!b || !$(".dq", w)) return; const d = b.dataset; if (d.dqGen) { S.gen = d.dqGen; S.q = ""; buscar(); } else if (d.dqDisco) abrirDisco(d.dqDisco); else if (d.dq === "atras") { callar(); S.disco = null; pintar(); } else if (d.dqOir) probar(S.disco.temas[+d.dqOir], b); else if (d.dqBajar) bajar(S.disco.temas[+d.dqBajar]); else if (d.dq === "todo") (async () => { b.disabled = true; for (const t of S.disco.temas.filter(x => !api.tengo(x.archivo, x.tam))) await bajar(t); })(); };
    w.onsubmit = e => { if (!e.target.matches(".dq-buscar")) return; e.preventDefault(); S.q = $("input", e.target).value.trim(); buscar(); }; if (!S.l && !S.disco) buscar(); else pintar();
  }
  function soltar() { if (caja) { caja.onclick = null; caja.onsubmit = null; } if (prueba) { callar(); Reproductor.callar(false); } caja = null; }
  return { usar: x => { api = x; }, montar, soltar };
})();

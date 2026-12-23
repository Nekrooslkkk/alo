/* ALÓ! · compartido.js — lo que llega «pegado» a otra cosa en Instagram y Messenger (0.9.1): respondieron tu historia, te mencionaron en la suya,
   te mandaron una publicación. El puente lo manda como un enlace larguísimo repetido dos veces; aquí se convierte en lo que ves en la app de verdad:
   una frase («Respondió a tu historia») y la foto. Sirve también para los mensajes que ya habían llegado, sin volver a bajarlos.
   Los datos vienen de tres partes: la etiqueta cl.alo.ig (scripts/puentes-alo/igconv/alo_historia.go), la vista previa del enlace, o el enlace a secas. */
"use strict";
const Compartido = (() => {
  const META = /(^|\.)(instagram|facebook|messenger|threads)\.(com|net)$/, ENLACE = /\[(https?:\/\/[^\]\s]+)\]\((https?:\/\/[^)\s]+)\)/g;
  const aUrl = t => { if (!t || !/^https?:/i.test(t)) return null; /* armar una URL cuesta: con miles de mensajes se notaba */ try { const u = new URL(String(t || "")); return /^https?:$/.test(u.protocol) ? u : null; } catch (e) { return null; } };
  const deMeta = t => { const u = aUrl(t); return !!u && META.test(u.hostname); };

  /* «[https://…](https://…?reel_id=…)» → nada si es de Instagram (ya va la foto o el botón); si es de otra parte, el enlace una sola vez */
  function limpiar(t) {
    t = String(t || ""); let hubo = false;
    const r = t.replace(ENLACE, (x, a, b) => { if (!b.startsWith(a)) return x; hubo = true; return deMeta(b) ? "" : b; });
    return hubo ? r.replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() : t;
  }

  /* c = el contenido del mensaje; de = "yo" u otra persona. Devuelve lo que hay que mostrar arriba del texto, o null */
  function leer(c, de) {
    const ig = c["cl.alo.ig"] && typeof c["cl.alo.ig"] === "object" ? c["cl.alo.ig"] : {}, lps = c["com.beeper.linkpreviews"], lp = (Array.isArray(lps) && lps[0]) || null;
    const enTexto = (/\]\((https?:\/\/[^)\s]+)\)/.exec(String(c.body || "")) || [])[1];
    const url = [ig.url, c.external_url, lp && (lp.matched_url || lp["og:url"]), enTexto].find(x => deMeta(x)) || "", tipo = String(ig.tipo || ""), yo = de === "yo";
    const foto = [ig.foto, lp && lp["og:image"]].find(x => /^mxc:\/\//.test(x || "")) || "";
    /* 0.9.5 · un reel, un TikTok o un video de YouTube que te mandaron (por WhatsApp o por donde sea): se ve aquí mismo (js/ver-aqui.js) */
    if (!tipo && !c.external_url && !enTexto && c.msgtype === "m.text") {
      const t = String(c.body || "").trim(), v = VerAqui.enTexto(t) || (lp && VerAqui.leer(lp.matched_url || lp["og:url"]));
      if (v) return { que: "enlace", foto, w: 0, h: 0, ver: v.url, reel: v.video, url: v.url, app: v.app, es: VerAqui.queEs(v), frase: "", solo: /^https:\/\/\S+$/.test(t), sitio: v.app,
        titulo: String((lp && lp["og:title"]) || VerAqui.queEs(v).replace(/^una? /, "").replace(/^./, x => x.toUpperCase())).slice(0, 160), desc: String((lp && lp["og:description"]) || "").slice(0, 160) };
    }
    const o = { foto, w: +(ig.w || (lp && lp["og:image:width"])) || 0, h: +(ig.h || (lp && lp["og:image:height"])) || 0, url, titulo: "", desc: "" };
    if (!url && !/^xma_(reel|story)/.test(tipo)) { /* un enlace cualquiera con vista previa (WhatsApp y demás): su tarjeta */
      const u = lp && aUrl(lp.matched_url || lp["og:url"]); if (!u || !(lp["og:title"] || foto)) return null;
      return Object.assign(o, { que: "enlace", url: u.href, frase: "", titulo: String(lp["og:title"] || u.hostname).slice(0, 160), desc: String(lp["og:description"] || "").slice(0, 220), sitio: u.hostname.replace(/^www\./, "") });
    }
    const u = aUrl(url), hist = u && /^\/stories\/([^/]+)\/(\d+)/.exec(u.pathname), app = u && /instagram|threads/.test(u.hostname) || tipo ? "Instagram" : "Facebook";
    o.app = app; o.titulo = String(ig.titulo || c["com.beeper.meta.full_post_title"] || (lp && lp["og:title"]) || "").slice(0, 160);
    if (hist || /^xma_(reel|story)/.test(tipo)) {
      const quien = hist ? decodeURIComponent(hist[1]) : "", mencion = /mention/.test(tipo) || /reel_mention/.test(url), resp = !mencion && (/reel_share/.test(tipo) || (!tipo && !!lp && c.msgtype === "m.text"));
      return Object.assign(o, { que: mencion ? "mencion" : resp ? "respuesta" : "historia", id: hist ? hist[2] : "", quien,
        frase: mencion ? (yo ? "Mención en tu historia" : "Te mencionó en su historia") : resp ? (yo ? "Respondiste a su historia" : "Respondió a tu historia")
          : (yo ? "Compartiste" : "Compartió") + " una historia" + (quien ? " de @" + quien : "") });
    }
    const pub = u && /^\/(?:[^/]+\/)?(p|reel|reels|tv)\/[\w-]+/.exec(u.pathname), autor = /^@?[\w.]{2,30}$/.test(o.titulo) ? o.titulo.replace(/^@/, "") : "";
    const reel = pub && (/reel|tv/.test(pub[1]) || /clip/.test(tipo));
    if (pub) return Object.assign(o, { que: "publicacion", autor, reel, ver: VerAqui.leer(url) ? url : "", frase: (yo ? "Compartiste " : "Compartió ") + (reel ? "un reel" : "una publicación") + (autor ? " de @" + autor : ""), titulo: autor ? "" : o.titulo });
    return Object.assign(o, { que: "enlace", frase: "", titulo: o.titulo || u.hostname + u.pathname, desc: "", sitio: u.hostname.replace(/^www\./, "") });
  }

  /* miFoto(id) = la foto de esa historia mía, si todavía está en este equipo */
  function html(m, ico, miFoto = () => "") {
    const c = m.comp; if (!c) return "";
    const frase = c.frase ? `<span class="cmp-frase">${ico}<span>${esc(c.frase)}</span></span>` : "", historia = ["respuesta", "mencion", "historia"].includes(c.que);
    const ver = c.ver ? (c.reel ? "" : `<button type="button" class="cmp-ver" data-ver-aqui="${esc(m.id)}">Ver la publicación</button>`) : c.url && c.que !== "respuesta" && c.que !== "enlace" ? `<a class="cmp-ver" href="${esc(c.url)}" target="_blank" rel="noopener">Ver en ${esc(c.app)}</a>` : "";
    if (m.media) return frase ? `<span class="cmp">${frase}</span>` : "";
    if (c.que === "enlace" && c.ver) return `<button type="button" class="cmp-tarjeta cmp-video" data-ver-aqui="${esc(m.id)}" title="Ver ${esc(c.es)} aquí"><span class="cmp-cuadro">${c.foto ? `<img ${fuente(c.foto)} alt="">` : ""}${c.reel ? '<span class="m-play">▶</span>' : ""}</span><span><b>${esc(c.titulo)}</b>${c.desc ? `<i>${esc(c.desc)}</i>` : ""}<small>${esc(c.app)} · se ve aquí</small></span></button>`;
    if (c.que === "enlace") return `<a class="cmp-tarjeta" href="${esc(c.url)}" target="_blank" rel="noopener">${c.foto ? `<img ${fuente(c.foto)} alt="">` : ""}<span><b>${esc(c.titulo)}</b>${c.desc ? `<i>${esc(c.desc)}</i>` : ""}<small>${esc(c.sitio || "")}</small></span></a>`;
    const local = c.id ? miFoto(c.id) : "", w = c.w || 9, h = c.h || 16, al = 156, an = Math.round(Math.max(72, Math.min(220, al * (historia && !c.w ? 9 / 16 : w / h))));
    const cuadro = c.foto || local ? `<button type="button" class="cmp-foto" ${c.ver ? "data-ver-aqui" : "data-cmp"}="${esc(m.id)}" title="${c.reel ? "Ver el reel" : c.ver ? "Ver la publicación" : "Ver la foto"}" style="--an:${an}px;--al:${al}px"><img ${c.foto ? fuente(c.foto) : `src="${esc(local)}"`} alt="${historia ? "La historia" : "La publicación"}">${c.reel ? '<span class="m-play">▶</span>' : ""}</button>`
      : c.ver ? `<button type="button" class="btn-aero cmp-boton" data-ver-aqui="${esc(m.id)}">▶ ${c.reel ? "Ver el reel" : "Ver la publicación"}</button>`
      : `<span class="cmp-sin">${historia ? "La historia ya no está disponible" : esc(c.titulo || "Publicación")}</span>`;
    return `<span class="cmp cmp-${c.que}">${frase}<span class="cmp-barra">${cuadro}</span>${ver}</span>`;
  }
  const fuente = mxc => { const l = Matrix.medioListo(mxc); return l ? `src="${esc(l)}"` : `data-mxc="${esc(mxc)}"`; };
  /* para la lista de chats y los avisos */
  function corto(m) {
    const c = m.comp; if (!c) return "";
    const mando = m.de === "yo" ? "Mandaste " : "Te mandó ";
    if (c.que === "publicacion") return (c.reel ? "🎬 " : "📷 ") + mando + (c.reel ? "un reel" : "una publicación") + (c.autor ? " de @" + c.autor : "");
    if (c.que === "enlace" && c.ver) return (c.reel ? "🎬 " : "📷 ") + (c.solo ? mando + c.es : m.texto);
    return c.frase && c.que !== "respuesta" && !m.texto ? "📷 " + c.frase : "";
  }

  return { leer, limpiar, html, corto };
})();

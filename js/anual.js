/* ALÓ! · anual.js — «Tu año en Aló!» (0.9; Vicente lo sacó del standby: «dale merequetengue»). Tu música y tus chats contados como se
   merecen: con luces, vidrio y tu propia música sonando de fondo. A diferencia del de Spotify: está TODO el año (y también por semana,
   por mes o de siempre), sale de tu equipo, se puede volver playlist y mandar como afiche. Nada se sube a ninguna parte. */
"use strict";
const Anual = (() => {
  const DURA = 8200, DIA = 864e5;
  let el = null, S = null, reloj = 0, i = 0, audio = null, url = "", turno = 0, quieto = false, laminas = [];
  const periodos = () => { const h = new Date(), a = h.getFullYear(), hoy = new Date(a, h.getMonth(), h.getDate()).getTime(); return { semana: ["Mi semana", hoy - 6 * DIA, hoy + DIA, "esta semana"], mes: ["Mi mes", new Date(a, h.getMonth(), 1).getTime(), hoy + DIA, "este mes"], anio: ["Mi " + a, new Date(a, 0, 1).getTime(), hoy + DIA, "este año"], siempre: ["Desde siempre", 0, hoy + DIA, "desde que usas Aló!"] }; };
  const num = n => Math.round(n).toLocaleString("es-CL"), veces = n => num(n) + (n === 1 ? " vez" : " veces"), hora = h => (h === 0 ? "medianoche" : h === 12 ? "mediodía" : (h % 12 || 12) + (h < 12 ? " de la mañana" : h < 20 ? " de la tarde" : " de la noche"));

  /* 0.9.6 (pedido de Vicente): por ahora solo el año. El de la semana y el del mes vuelven cuando él diga cómo los quiere */
  const SOLO_ANIO = true;
  const deChats = p => (window.aloResumenChats ? window.aloResumenChats(p[1], p[2]) : null);
  /* 0.9.14.2 · en enero se cuenta el año que acaba de terminar: el 1 de enero uno quiere ver el que pasó, no uno vacío. Si hay más de un año con algo, se elige en la portada */
  const unAnio = a => { const y = periodos().anio; return a === new Date().getFullYear() ? y : ["Mi " + a, new Date(a, 0, 1).getTime(), new Date(a + 1, 0, 1).getTime(), "en " + a]; };
  function conAlgo(d) {
    const este = new Date().getFullYear(), l = new Set(d.reproducciones.filter(r => d.canciones[r.id]).map(r => new Date(r.t).getFullYear()).filter(a => a > 2000 && a <= este)); [este - 1, este].forEach(a => { const c = l.has(a) ? null : deChats(unAnio(a)); if (c && c.total) l.add(a); });
    return [...l].sort((a, b) => a - b);
  }
  async function abrir(cual = "anio") {
    const d = await Reproductor.datos(), h = new Date(), anios = conAlgo(d), pedido = /^\d{4}$/.test(cual) ? +cual : 0;
    if (SOLO_ANIO || pedido) cual = "anio";
    const anio = pedido || (h.getMonth() === 0 && anios.includes(h.getFullYear() - 1) ? h.getFullYear() - 1 : h.getFullYear()), p = cual === "anio" ? unAnio(anio) : periodos()[cual], r = Musica.resumen(d.reproducciones, d.canciones, p[1], p[2]);
    S = { cual, anio, anios, p, r, chats: deChats(p), titulo: p[0], pers: r.escuchadas >= 8 ? Musica.personalidad(r) : null };
    S.fotos = {}; await Promise.all(r.artistas.slice(0, 3).map(a => a.id).concat(r.canciones.map(c => c.id)).map(async id => { S.fotos[id] = await Reproductor.caratulaDe(id).catch(() => ""); }));
    if (!el) {
      el = nodo(`<div class="an" role="dialog" aria-modal="true" aria-label="Tu año en Aló!"><div class="an-fondo" aria-hidden="true"><i class="an-luz a"></i><i class="an-luz b"></i><i class="an-luz c"></i>${Array.from({ length: 16 }, (_, k) => `<i class="an-burbuja" style="--x:${(k * 61) % 100};--s:${16 + (k * 37) % 74}px;--d:${9 + (k * 7) % 11}s;--r:${-(k * 13) % 19}s"></i>`).join("")}</div>
        <div class="an-marco"><div class="an-barras" aria-hidden="true"></div><button type="button" class="an-x" aria-label="Cerrar">×</button><div class="an-lamina" aria-live="polite"></div><button type="button" class="an-lado izq" aria-label="Anterior"></button><button type="button" class="an-lado der" aria-label="Siguiente"></button></div></div>`);
      document.body.appendChild(el); Reproductor.callar(true);
      $(".an-x", el).onclick = cerrar; $(".izq", el).onclick = () => ir(i - 1); $(".der", el).onclick = () => ir(i + 1);
      const m = $(".an-marco", el); m.addEventListener("pointerdown", e => { if (!e.target.closest(".an-lamina button,.an-x")) pausar(true); }); ["pointerup", "pointercancel", "pointerleave"].forEach(t => m.addEventListener(t, () => pausar(false)));
      document.addEventListener("keydown", teclas);
    }
    laminas = armar(); ir(0);
  }
  const teclas = e => { if (!el) return; if (e.key === "Escape") cerrar(); else if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); ir(i + 1); } else if (e.key === "ArrowLeft") ir(i - 1); };
  function cerrar() { clearTimeout(reloj); document.removeEventListener("keydown", teclas); if (audio) audio.pause(); if (url) URL.revokeObjectURL(url); audio = null; url = ""; if (el) el.remove(); el = null; Reproductor.callar(false); }
  function pausar(si) { if (!el) return; el.classList.toggle("pausa", si); clearTimeout(reloj); if (!si) seguir(); }
  const seguir = () => { clearTimeout(reloj); if (i > 0 && i < laminas.length - 1 && !quieto) reloj = setTimeout(() => ir(i + 1), DURA); };
  function ir(k) {
    if (!el || k < 0) return; if (k >= laminas.length) return; i = k; quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const l = laminas[i]; el.dataset.color = l.color;
    $(".an-barras", el).innerHTML = laminas.map((x, n) => `<i class="${n < i ? "ya" : n === i ? "va" : ""}"><b></b></i>`).join("");
    const c = $(".an-lamina", el); c.className = "an-lamina l-" + l.id; c.innerHTML = l.html; void c.offsetWidth; c.classList.add("entra");
    $$("[data-cuenta]", c).forEach(contar); if (l.al) l.al(c); if (l.suena !== undefined) sonar(l.suena); el.classList.remove("pausa"); seguir();
  }
  function contar(x) { const f = +x.dataset.cuenta, t0 = performance.now(), T = quieto ? 1 : 1700; const paso = t => { const k = Math.min(1, (t - t0) / T), v = 1 - Math.pow(1 - k, 4); x.textContent = num(f * v); if (k < 1 && x.isConnected) requestAnimationFrame(paso); }; requestAnimationFrame(paso); }
  /* suena un pedazo de TU canción mientras se cuenta, subiendo de a poco */
  async function sonar(id) {
    const n = ++turno; const baja = audio; if (baja) { const v = setInterval(() => { baja.volume = Math.max(0, baja.volume - .08); if (baja.volume <= .01) { clearInterval(v); baja.pause(); } }, 60); }
    if (!id) return; const b = await Reproductor.archivoDe(id).catch(() => null); if (!b || n !== turno || !el || /^video/.test(b.type)) return;
    const u = URL.createObjectURL(b), a = new Audio(u); a.volume = 0; a.onloadedmetadata = () => { if (isFinite(a.duration) && a.duration > 60) a.currentTime = a.duration * .35; }; if (url) URL.revokeObjectURL(url); url = u; audio = a;
    a.play().then(() => { const v = setInterval(() => { if (a !== audio) return clearInterval(v); a.volume = Math.min(.55, a.volume + .04); if (a.volume >= .54) clearInterval(v); }, 80); }).catch(() => {});
  }
  const foto = (id, t) => (S.fotos[id] ? `<span class="an-foto" style="background-image:url('${S.fotos[id]}')"></span>` : `<span class="an-foto sin">${esc((String(t || "♪").trim()[0] || "♪").toUpperCase())}</span>`);

  /* ---------- las láminas ---------- */
  function armar() {
    const { r, chats: c, p } = S, l = [], hay = r.escuchadas > 0, cual = p[3];
    const anio = S.cual === "anio" ? String(S.anio) : S.titulo;
    l.push({ id: "portada", color: "noche", suena: hay ? r.canciones[0].id : null, html: `<img class="an-logo" src="img/logo.webp" alt=""><p class="an-pre">Tu año en Aló!</p><h2 class="an-cromo${anio.length > 5 ? " largo" : ""}" data-t="${esc(anio)}">${esc(anio)}</h2><p>${hay || (c && c.total) ? "Esto fue lo que sonó y con quién hablaste. Sube el volumen." : "Todavía no hay nada que contar: pon música en el Reproductor y conversa, que yo voy anotando."}</p>${SOLO_ANIO ? (S.anios.length > 1 ? `<div class="an-per" role="group" aria-label="Qué año">${S.anios.slice(-5).map(a => `<button type="button" data-per="${a}" aria-pressed="${a === S.anio}">${a}</button>`).join("")}</div>` : "") : `<div class="an-per">${Object.entries(periodos()).map(([k, x]) => `<button type="button" data-per="${k}" aria-pressed="${k === S.cual}">${k === "anio" ? x[0].slice(3) : { semana: "Semana", mes: "Mes", siempre: "Siempre" }[k]}</button>`).join("")}</div>`}${hay || (c && c.total) ? '<button type="button" class="an-dale" data-dale>▶ Dale</button>' : ""}`, al: x => { x.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.per) abrir(b.dataset.per); else if ("dale" in b.dataset) ir(1); }; } });
    if (hay) {
      const partidos = Math.round(r.minutos / 90);
      l.push({ id: "minutos", color: "rubi", html: `<p class="an-pre">Escuchaste</p><h2 class="an-cromo" data-cuenta="${r.minutos}">0</h2><p class="an-gr">minutos de música ${cual}</p><div class="an-vu" aria-hidden="true">${Array.from({ length: 22 }, (_, k) => `<i style="--k:${k}"></i>`).join("")}</div><p>${partidos > 1 ? `Son <b>${num(partidos)} partidos completos</b>, sin el entretiempo.` : "Recién calentando motores."} ${num(r.escuchadas)} canciones puestas, ${num(r.distintas)} distintas.</p>` });
      const pod = [r.artistas[1], r.artistas[0], r.artistas[2]], tope = r.artistas[0].veces;
      l.push({ id: "artistas", color: "aurora", suena: r.artistas[0].id, html: `<p class="an-pre">Quien más sonó</p><h3>${esc(r.artistas[0].artista)}</h3><div class="an-podio">${pod.map((a, k) => (a ? `<div class="pd p${[2, 1, 3][k]}" style="--h:${Math.max(.28, a.veces / tope)}">${foto(a.id, a.artista)}<span class="pd-n">${esc(a.artista)}</span><i><b>${[2, 1, 3][k]}</b></i></div>` : "<div></div>")).join("")}</div><p>${veces(r.artistas[0].veces)} · ${num(r.artistas[0].min)} minutos.${r.nuevos && S.cual !== "siempre" ? ` Conociste <b>${num(r.nuevos)}</b> ${r.nuevos === 1 ? "artista" : "artistas"} que nunca habías puesto.` : ""}</p>` });
      l.push({ id: "canciones", color: "cobre", suena: r.canciones[0].id, html: `<p class="an-pre">Tus canciones</p><ol class="an-top">${r.canciones.map((x, k) => `<li style="--k:${k};--w:${x.veces / r.canciones[0].veces}">${foto(x.id, x.titulo)}<span><b>${esc(x.titulo)}</b><small>${esc(x.artista)}</small><i></i></span><em>${num(x.veces)}</em></li>`).join("")}</ol>` });
      const mx = Math.max(...r.porHora), pt = (h, q) => { const a = (h / 24) * 2 * Math.PI - Math.PI / 2; return [100 + Math.cos(a) * q, 100 + Math.sin(a) * q].map(z => z.toFixed(1)).join(" "); };
      l.push({ id: "reloj", color: r.hora >= 20 || r.hora < 6 ? "noche" : "cielo", html: `<p class="an-pre">Tu hora es</p><h3>las ${hora(r.hora)}</h3><svg class="an-reloj" viewBox="0 0 200 200" role="img" aria-label="Música por hora del día"><defs><linearGradient id="anr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#ffd76a"/><stop offset="1" stop-color="#ff5a3c"/></linearGradient></defs><circle cx="100" cy="100" r="44" fill="rgba(0,0,0,.35)" stroke="rgba(255,255,255,.35)"/>${r.porHora.map((n, h) => { const q = 48 + 42 * (n / mx); return n ? `<path d="M${pt(h - .38, 47)}L${pt(h - .38, q)}A${q} ${q} 0 0 1 ${pt(h + .38, q)}L${pt(h + .38, 47)}Z" fill="${h === r.hora ? "url(#anr)" : "rgba(255,255,255,.42)"}" style="--k:${h}"/>` : ""; }).join("")}${[0, 6, 12, 18].map(h => `<text x="${pt(h, 34).split(" ")[0]}" y="${+pt(h, 34).split(" ")[1] + 4}" text-anchor="middle">${h}</text>`).join("")}</svg><p>${r.mes && S.cual !== "semana" && S.cual !== "mes" ? `Y tu mes más musical fue <b>${r.mes}</b>.` : "Cada pétalo es una hora del día."}</p>` });
      l.push({ id: "racha", color: "bosque", html: `<p class="an-pre">Tu racha</p><h2 class="an-cromo" data-cuenta="${r.racha}">0</h2><p class="an-gr">${r.racha === 1 ? "día" : "días seguidos"} con música</p>${calendario(r, p)}<p>En total fueron <b>${num(r.dias)}</b> ${r.dias === 1 ? "día" : "días"}.${r.primera && S.cual !== "semana" ? ` Partiste el ${new Date(r.primeraT).toLocaleDateString("es-CL", { day: "numeric", month: "long" })} con «${esc(r.primera.titulo)}».` : ""}</p>` });
      if (S.pers) l.push({ id: "personalidad", color: "uva", html: `<p class="an-pre">Entonces eres…</p><div class="an-orbe"><span class="emo">${S.pers.icono}</span></div><h3>${esc(S.pers.nombre)}</h3><p>${esc(S.pers.texto)}</p>` });
    }
    if (c && c.total) l.push({ id: "chats", color: "cielo", suena: hay ? r.canciones[Math.min(1, r.canciones.length - 1)].id : null, html: `<p class="an-pre">Y conversaste</p><h2 class="an-cromo" data-cuenta="${c.total}">0</h2><p class="an-gr">mensajes ${cual}</p>${c.emojis.length ? `<div class="an-emos" aria-hidden="true">${Array.from({ length: 14 }, (_, k) => `<span class="emo" style="--k:${k};--x:${(k * 53) % 96}">${c.emojis[k % c.emojis.length][0]}</span>`).join("")}</div>` : ""}<ol class="an-top an-gente">${c.personas.slice(0, 4).map((x, k) => `<li style="--k:${k};--w:${x.n / c.personas[0].n}">${x.av}<span><b>${esc(x.nombre)}</b><small>${esc(x.red)}</small><i></i></span><em>${num(x.n)}</em></li>`).join("")}</ol><p>${c.emojis.length ? `Tu emoji: <span class="emo">${c.emojis[0][0]}</span> (${veces(c.emojis[0][1])}). ` : ""}Es lo que hay guardado en este equipo.</p>` });
    if (l.length > 1) l.push({ id: "final", color: "rubi", html: `<canvas class="an-afiche" width="1080" height="1920" role="img" aria-label="Afiche con tu resumen"></canvas><div class="an-fin"><button type="button" class="an-dale" data-f="mandar">Mandar a un chat</button><button type="button" data-f="bajar">Guardar imagen</button>${hay && r.canciones.length > 1 ? '<button type="button" data-f="lista">Hacer la playlist</button>' : ""}<button type="button" data-f="otra">Ver de nuevo</button></div>`, al: final });
    return l;
  }
  function calendario(r, p) {
    const hoy = Date.now(), ini = p[1] || r.primeraT || hoy, fin = Math.min(p[2], hoy + DIA), n = Math.min(371, Math.max(7, Math.round((fin - ini) / DIA))), d0 = new Date(Math.max(ini, fin - n * DIA)), mx = Math.max(1, ...Object.values(r.porDia)), o = [];
    for (let k = 0; k < n; k++) { const d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + k); if (+d >= fin) break; const v = r.porDia[d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate()] || 0; o.push(`<i style="--v:${v ? (.28 + .72 * Math.sqrt(v / mx)).toFixed(2) : 0}"></i>`); }
    return `<div class="an-cal${n < 40 ? " chico" : ""}" aria-hidden="true">${o.join("")}</div>`;
  }
  async function final(x) {
    clearTimeout(reloj); const cv = $("canvas", x); await afiche(cv);
    x.onclick = async e => {
      const b = e.target.closest("[data-f]"); if (!b) return; const q = b.dataset.f, nom = "Tu año en Aló! - " + S.titulo + ".png";
      if (q === "otra") return ir(0);
      if (q === "lista") { Reproductor.hacerPlaylist("Lo mejor: " + S.titulo, S.r.canciones.map(c => c.id)); b.textContent = "Playlist lista ✓"; return; }
      const f = await new Promise(ok => cv.toBlob(ok, "image/png"));
      if (q === "bajar") { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }
      else if (window.aloMandarArchivo) { cerrar(); window.aloMandarArchivo(new File([f], nom, { type: "image/png" })); }
    };
  }
  const cargar = src => new Promise(ok => { const m = new Image(); m.onload = () => ok(m); m.onerror = () => ok(null); m.src = src; });
  async function afiche(cv) {
    const g = cv.getContext("2d"), W = 1080, H = 1920, { r, chats: c } = S, F = '"Segoe UI",Tahoma,"Alo Sans",sans-serif';
    const f = g.createRadialGradient(W * .62, H * .3, 60, W * .5, H * .45, H * .8); f.addColorStop(0, "#d01226"); f.addColorStop(.4, "#6d0410"); f.addColorStop(.75, "#1f0005"); f.addColorStop(1, "#060001"); g.fillStyle = f; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter"; [["#2fd7ff", .34, 90], ["#ffb347", .5, 60], ["#ff4060", .7, 110]].forEach(([col, y, a], k) => { for (let z = 0; z < 26; z++) { g.beginPath(); g.strokeStyle = col; g.globalAlpha = .05; g.lineWidth = 2 + z * .7; for (let x = -20; x <= W + 20; x += 24) { const yy = H * y + Math.sin(x / 210 + k * 2 + z * .035) * a + Math.cos(x / 97 + k) * a * .3 + z * 2.4; if (x < 0) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke(); } }); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    const logo = await cargar("img/logo.webp"), letras = await cargar("img/alo-letras.webp"); if (logo) g.drawImage(logo, 70, 70, 190, 190); if (letras) g.drawImage(letras, 280, 90, 330, 330 * letras.height / letras.width);
    const txt = (t, x, y, s, col = "#fff", al = "left", ancho) => { g.font = s + " " + F; g.textAlign = al; g.fillStyle = col; g.shadowColor = "rgba(0,0,0,.7)"; g.shadowBlur = 12; g.shadowOffsetY = 3; g.fillText(t, x, y, ancho); g.shadowBlur = 0; g.shadowOffsetY = 0; };
    const cromo = (t, x, y, px, ancho) => { g.font = "900 " + px + "px " + F; g.textAlign = "left"; while (g.measureText(t).width > ancho && px > 60) { px -= 6; g.font = "900 " + px + "px " + F; } const q = g.createLinearGradient(0, y - px * .78, 0, y); q.addColorStop(0, "#fff"); q.addColorStop(.48, "#cfd9e4"); q.addColorStop(.52, "#6f7f91"); q.addColorStop(.8, "#e9f0f6"); q.addColorStop(1, "#fff"); g.lineJoin = "round"; g.lineWidth = 16; g.strokeStyle = "rgba(0,0,0,.65)"; g.strokeText(t, x, y); g.fillStyle = q; g.fillText(t, x, y); };
    cromo(S.titulo.replace(/^Mi (?=\d)/, ""), 66, 500, 260, W - 140);
    const vidrio = (x, y, w, h) => { g.beginPath(); g.roundRect(x, y, w, h, 26); g.fillStyle = "rgba(0,0,0,.42)"; g.fill(); const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, "rgba(255,255,255,.24)"); q.addColorStop(.5, "rgba(255,255,255,.05)"); q.addColorStop(.51, "rgba(0,0,0,.08)"); g.fillStyle = q; g.fill(); g.strokeStyle = "rgba(255,255,255,.34)"; g.lineWidth = 2; g.stroke(); };
    let y = 570;
    if (r.escuchadas) {
      vidrio(60, y, 465, 190); txt(num(r.minutos), 92, y + 105, "800 84px", "#fff", "left", 400); txt("minutos de música", 94, y + 155, "30px", "#ffd9dd"); vidrio(555, y, 465, 190); txt(num(r.racha), 587, y + 105, "800 84px"); txt(r.racha === 1 ? "día con música" : "días seguidos", 589, y + 155, "30px", "#ffd9dd"); y += 220;
      vidrio(60, y, 960, 520); txt("Artistas", 94, y + 62, "700 34px", "#ffcf6b"); r.artistas.forEach((a, k) => { txt(k + 1 + "", 94, y + 138 + k * 82, "800 44px", "rgba(255,255,255,.55)"); txt(a.artista, 160, y + 138 + k * 82, "600 42px", "#fff", "left", 640); txt(num(a.veces), 986, y + 138 + k * 82, "40px", "#ffd9dd", "right"); }); y += 550;
      vidrio(60, y, 960, 370); txt("Canciones", 94, y + 62, "700 34px", "#ffcf6b"); r.canciones.slice(0, 3).forEach((a, k) => { txt(k + 1 + "", 94, y + 142 + k * 86, "800 44px", "rgba(255,255,255,.55)"); txt(a.titulo, 160, y + 130 + k * 86, "600 38px", "#fff", "left", 820); txt(a.artista, 160, y + 164 + k * 86, "26px", "#ffd9dd", "left", 820); }); y += 400;
    }
    if (S.pers) txt(S.pers.icono + "  " + S.pers.nombre, W / 2, Math.min(y + 40, 1800), "700 46px", "#fff", "center", 960);
    else if (c && c.total && !r.escuchadas) { vidrio(60, y, 960, 260); txt(num(c.total), 94, y + 130, "800 110px"); txt("mensajes, y el que más: " + ((c.personas[0] || {}).nombre || ""), 96, y + 200, "36px", "#ffd9dd", "left", 900); }
    txt("hecho en mi equipo, sin subir nada · Aló!", W / 2, H - 46, "28px", "rgba(255,255,255,.62)", "center");
  }
  return { abrir, cerrar, _: () => ({ S, i, laminas, ir }) };
})();

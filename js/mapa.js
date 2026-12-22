/* ALÓ! · mapa.js — ubicaciones con mapa de verdad (0.8): la tarjeta en el chat, la ventana para moverse y mandar la tuya.
   Mapa: © colaboradores de OpenStreetMap (ODbL). Los cuadritos los pide y guarda tu servidor (servidor/mapa.go): a nadie de
   afuera le llega desde qué equipo miras qué lugar. Sin librerías: un <canvas> que se dibuja solo cuando algo cambia. */
"use strict";
const Mapa = (() => {
  const LADO = 256, ZMAX = 19, guardados = new Map();
  const aXY = (lat, lon, z) => { const n = LADO * Math.pow(2, z), s = Math.sin(Math.max(-85.05, Math.min(85.05, lat)) * Math.PI / 180); return [(lon + 180) / 360 * n, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
  const aLugar = (x, y, z) => { const n = LADO * Math.pow(2, z), k = Math.PI - 2 * Math.PI * y / n; return [180 / Math.PI * Math.atan(.5 * (Math.exp(k) - Math.exp(-k))), x / n * 360 - 180]; };
  const vale = (lat, lon) => isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

  /* ---------- entender un mensaje: ¿trae un lugar? ---------- */
  const N = "(-?\\d{1,3}\\.\\d{3,})", ENLACES = [
    new RegExp("https?://(?:maps\\.google\\.[a-z.]+|(?:www\\.)?google\\.[a-z.]+/maps)[^\\s]*?[?&](?:q|query|ll|destination)=(?:loc:)?" + N + "(?:,|%2C)\\+?" + N, "i"),
    new RegExp("https?://(?:www\\.)?google\\.[a-z.]+/maps/[^\\s]*?@" + N + "," + N, "i"),
    new RegExp("https?://(?:www\\.)?openstreetmap\\.org/[^\\s]*?mlat=" + N + "&(?:amp;)?mlon=" + N, "i"),
    new RegExp("https?://maps\\.apple\\.com/[^\\s]*?[?&](?:ll|q)=" + N + "(?:,|%2C)" + N, "i")];
  const COORD = /^[\d.°'"\s,NSEOW-]+$/;
  /* m.location (WhatsApp, Telegram y Aló!): nombre y dirección sin las coordenadas ni el enlace crudo */
  function deEvento(c) {
    const g = /^geo:(-?[\d.]+),(-?[\d.]+)/.exec(c.geo_uri || "");
    if (!g || !vale(+g[1], +g[2])) return null;
    const l = { lat: +g[1], lon: +g[2], nombre: "", dir: "", vivo: /^live location/i.test(c.body || "") };
    const lineas = String(c.body || "").replace(/^(live )?location:\s*/i, "").split("\n").map(x => x.trim()).filter(x => x && !/^https?:\/\//.test(x) && !COORD.test(x) && !/^live updates are only/i.test(x));
    if (lineas[0] && !/^(ubicaci[oó]n|location|mi ubicaci[oó]n)$/i.test(lineas[0])) l.nombre = lineas[0].slice(0, 120);
    l.dir = lineas.slice(1).join(", ").slice(0, 200);
    return l;
  }
  /* un enlace de mapas dentro de un texto: también se ve como mapa */
  function deTexto(t) {
    for (const re of ENLACES) { const g = re.exec(t || ""); if (g && vale(+g[1], +g[2])) return { lat: +g[1], lon: +g[2], nombre: "", dir: "", enTexto: true, solo: t.trim().replace(/^📍[^\n]*\n?/, "").replace(/^\S+$/, "") === "" }; }
    return null;
  }

  /* ---------- los cuadritos ---------- */
  function cuadrito(z, x, y) {
    const n = Math.pow(2, z), k = z + "/" + (((x % n) + n) % n) + "/" + y;
    if (y < 0 || y >= n) return Promise.resolve(null);
    if (guardados.has(k)) return guardados.get(k);
    if (guardados.size > 240) guardados.delete(guardados.keys().next().value);
    const s = Matrix.sesion();
    const p = !s ? Promise.resolve(null) : fetch(s.hs + "/_alo/mapa/" + k, { headers: { Authorization: "Bearer " + s.token } })
      .then(r => (r.ok ? r.blob() : Promise.reject(new Error("mapa " + r.status)))).then(b => createImageBitmap(b)).catch(() => { setTimeout(() => guardados.delete(k), 15000); return null; });
    guardados.set(k, p);
    return p;
  }

  /* ---------- un mapa en un <canvas>: se arrastra, rueda, dos dedos y + − ---------- */
  function crear(cont, o) {
    const e = { lat: o.lat, lon: o.lon, z: o.z || 16 }, cv = document.createElement("canvas");
    cv.className = "mp-lienzo"; cont.classList.add("mp"); cont.prepend(cv);
    cont.insertAdjacentHTML("beforeend", '<span class="mp-pin" aria-hidden="true"><i></i></span><a class="mp-credito" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>');
    const pin = $(".mp-pin", cont), g = cv.getContext("2d");
    let turno = 0, pedido = 0;
    const pintar = () => { if (!pedido) pedido = requestAnimationFrame(dibujar); };
    async function dibujar() {
      pedido = 0;
      const dpr = Math.min(2, devicePixelRatio || 1), w = cont.clientWidth, h = cont.clientHeight, mio = ++turno;
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const z = Math.round(e.z), esc2 = Math.pow(2, e.z - z), [cx, cy] = aXY(e.lat, e.lon, z), x0 = cx - w / 2 / esc2, y0 = cy - h / 2 / esc2;
      const lugar = o.pin === "centro" ? [w / 2, h / 2] : (([px, py]) => [(px - x0) * esc2, (py - y0) * esc2])(aXY(o.lat, o.lon, z));
      pin.style.transform = `translate(${lugar[0]}px,${lugar[1]}px)`;
      const l = [];
      for (let x = Math.floor(x0 / LADO); x <= Math.floor((x0 + w / esc2) / LADO); x++) for (let y = Math.floor(y0 / LADO); y <= Math.floor((y0 + h / esc2) / LADO); y++) l.push([x, y]);
      const poner = (img, x, y) => { const a = (x * LADO - x0) * esc2 * dpr, b = (y * LADO - y0) * esc2 * dpr, t = LADO * esc2 * dpr; if (img) g.drawImage(img, a, b, t + 1, t + 1); else { g.fillStyle = "#dfe3e6"; g.fillRect(a, b, t + 1, t + 1); g.strokeStyle = "rgba(0,0,0,.07)"; g.strokeRect(a, b, t, t); } };
      let faltan = 0;
      const ims = await Promise.all(l.map(([x, y]) => { const p = cuadrito(z, x, y); return Promise.race([p, new Promise(ok => setTimeout(() => ok(undefined), 60))]).then(i => { if (i === undefined) { faltan++; p.then(() => { if (mio === turno) pintar(); }); } return i; }); }));
      if (mio !== turno) return;
      l.forEach(([x, y], i) => poner(ims[i], x, y));
      cont.classList.toggle("sin-mapa", !faltan && ims.every(i => !i));
    }
    const mover = (dx, dy) => { const [x, y] = aXY(e.lat, e.lon, e.z); [e.lat, e.lon] = aLugar(x - dx, y - dy, e.z); if (o.alMover) o.alMover(e); pintar(); };
    const zoom = (d, px, py) => {
      const z = Math.max(3, Math.min(ZMAX, e.z + d)), w = cont.clientWidth / 2, h = cont.clientHeight / 2, ax = (px == null ? w : px) - w, ay = (py == null ? h : py) - h;
      const [x, y] = aXY(e.lat, e.lon, e.z), k = Math.pow(2, z - e.z);
      if (o.pin === "centro" && px == null) { e.z = z; return pintar(); }
      [e.lat, e.lon] = aLugar((x + ax) * k - ax, (y + ay) * k - ay, z); e.z = z; if (o.alMover) o.alMover(e); pintar();
    };
    if (!o.quieto) {
      const dedos = new Map(); let sep = 0;
      cv.addEventListener("pointerdown", ev => { cv.setPointerCapture(ev.pointerId); dedos.set(ev.pointerId, [ev.offsetX, ev.offsetY]); });
      cv.addEventListener("pointermove", ev => {
        const a = dedos.get(ev.pointerId); if (!a) return;
        dedos.set(ev.pointerId, [ev.offsetX, ev.offsetY]);
        if (dedos.size === 1) return mover(ev.offsetX - a[0], ev.offsetY - a[1]);
        const [p, q] = [...dedos.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (sep) zoom(Math.log2(d / sep), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
        sep = d;
      });
      ["pointerup", "pointercancel"].forEach(t => cv.addEventListener(t, ev => { dedos.delete(ev.pointerId); sep = 0; }));
      cv.addEventListener("wheel", ev => { ev.preventDefault(); zoom(ev.deltaY < 0 ? .5 : -.5, ev.offsetX, ev.offsetY); }, { passive: false });
      cv.addEventListener("dblclick", ev => zoom(1, ev.offsetX, ev.offsetY));
      const b = nodo('<div class="mp-zoom"><button type="button" aria-label="Acercar">+</button><button type="button" aria-label="Alejar">−</button></div>');
      b.children[0].onclick = () => zoom(1); b.children[1].onclick = () => zoom(-1);
      cont.appendChild(b);
    }
    new ResizeObserver(pintar).observe(cont);
    pintar();
    return { estado: e, ir: (lat, lon, z) => { e.lat = lat; e.lon = lon; if (z) e.z = z; if (o.alMover) o.alMover(e); pintar(); }, lienzo: cv };
  }

  /* ---------- la tarjeta del chat ---------- */
  function tarjeta(m) {
    const l = m.lugar;
    return `<button type="button" class="m-lugar" data-lugar="${esc(m.id)}" title="Ver el mapa"><span class="ml-mapa" data-lat="${l.lat}" data-lon="${l.lon}"></span><span class="ml-pie">${glifo("g-lugar", "")}<span><b>${esc(l.nombre || (l.vivo ? "Ubicación en vivo" : "Ubicación"))}</b>${l.dir || l.vivo ? `<small>${esc(l.dir || "Se mueve solo en WhatsApp: aquí se ve dónde partió")}</small>` : ""}</span></span></button>`;
  }
  let ojo = null;
  function activar(caja) {
    const l = $$(".ml-mapa:not(.mp)", caja);
    if (!l.length) return;
    const poner = x => { if (!x.classList.contains("mp")) crear(x, { lat: +x.dataset.lat, lon: +x.dataset.lon, z: 15, quieto: true }); };
    if (!ojo && "IntersectionObserver" in window) ojo = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { ojo.unobserve(e.target); poner(e.target); } }), { rootMargin: "250px" });
    l.forEach(x => (ojo ? ojo.observe(x) : poner(x)));
  }
  const enlaceGoogle = l => "https://www.google.com/maps/search/?api=1&query=" + l.lat + "," + l.lon, enlaceIr = l => "https://www.google.com/maps/dir/?api=1&destination=" + l.lat + "," + l.lon;
  function ver(l, quien) {
    Ventanas.abrir({ id: "mapa", titulo: (l.nombre || "Ubicación") + (quien ? " · " + quien : ""), icono: glifo("g-lugar", ""), ancho: 760, alto: 560, clase: "v-mapa", contenido: cuerpo => {
      cuerpo.innerHTML = `<div class="mp-grande"></div><div class="mp-pie"><div><b>${esc(l.nombre || "Ubicación")}</b><small>${esc(l.dir || l.lat.toFixed(5) + ", " + l.lon.toFixed(5))}</small></div><button type="button" class="btn-aero" data-m="ir">Cómo llegar</button><button type="button" class="btn" data-m="copiar">Copiar</button></div>`;
      crear($(".mp-grande", cuerpo), { lat: l.lat, lon: l.lon, z: 16 });
      $("[data-m=ir]", cuerpo).onclick = () => { if (Rutas.cubre(l)) { Ventanas.cerrar("mapa"); Rutas.ir(l); } else abrirFuera(enlaceIr(l)); }; /* en la Región Metropolitana, con el Mapa de Aló! */
      $("[data-m=copiar]", cuerpo).onclick = async e => { try { await navigator.clipboard.writeText(enlaceGoogle(l)); e.target.textContent = "Copiado ✓"; } catch (er) { e.target.textContent = "No se pudo"; } };
    } });
  }

  /* ---------- mandar una ubicación: la tuya, o la que elijas moviendo el mapa ---------- */
  function elegir(nombre, mandar, grande = false) {
    const ant = Almacen.leer("ultimoLugar", null) || { lat: -33.4372, lon: -70.6506, z: 12 }; /* la primera vez: Plaza de Armas de Santiago */
    Ventanas.abrir({ id: "mapa-elegir", titulo: "Mandar una ubicación a " + nombre, icono: glifo("g-lugar", ""), ancho: 640, alto: 600, clase: "v-mapa", contenido: cuerpo => {
      cuerpo.innerHTML = `<div class="mp-grande"></div><form class="mp-pie mp-mandar"><button type="button" class="btn" data-m="yo">${glifo("g-lugar", "")} Donde estoy</button><input type="text" maxlength="100" placeholder="Nombre del lugar (si quieres)" aria-label="Nombre del lugar"><button type="submit" class="btn-aero">Mandar</button><small class="nota" role="status">Mueve el mapa hasta que la aguja quede en el lugar.</small></form>`;
      const m = crear($(".mp-grande", cuerpo), { lat: ant.lat, lon: ant.lon, z: ant.z || 15, pin: "centro" }), nota = $(".nota", cuerpo), b = $("[data-m=yo]", cuerpo);
      const yo = () => {
        if (!navigator.geolocation) { nota.textContent = "Este equipo no sabe dónde está: mueve el mapa."; return; }
        b.disabled = true; nota.textContent = "Buscando dónde estás…";
        navigator.geolocation.getCurrentPosition(p => { b.disabled = false; m.ir(p.coords.latitude, p.coords.longitude, 17); nota.textContent = "Con un margen de unos " + Math.round(p.coords.accuracy) + " metros. Puedes ajustarlo moviendo el mapa."; },
          e => { b.disabled = false; nota.textContent = e.code === 1 ? "No diste el permiso de ubicación: mueve el mapa a mano." : "No se pudo saber dónde estás: mueve el mapa a mano."; }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
      };
      b.onclick = yo;
      if (esMovil()) yo();
      $("form", cuerpo).onsubmit = async e => {
        e.preventDefault();
        const l = { lat: +m.estado.lat.toFixed(6), lon: +m.estado.lon.toFixed(6), nombre: $("input", cuerpo).value.trim(), dir: "" };
        Almacen.escribir("ultimoLugar", { lat: l.lat, lon: l.lon, z: Math.round(m.estado.z) });
        const mini = await (grande ? foto(l, 720, 480, 16) : foto(l)).catch(() => null);
        Ventanas.cerrar("mapa-elegir");
        mandar(l, mini);
      };
    } });
  }
  /* una foto chica del mapa con su aguja: es lo que se ve en el WhatsApp de la otra persona antes de tocar */
  async function foto(l, w = 300, h = 180, z = 15) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"), [cx, cy] = aXY(l.lat, l.lon, z), x0 = cx - w / 2, y0 = cy - h / 2;
    let hubo = false;
    for (let x = Math.floor(x0 / LADO); x * LADO < x0 + w; x++) for (let y = Math.floor(y0 / LADO); y * LADO < y0 + h; y++) { const i = await cuadrito(z, x, y); if (i) { hubo = true; g.drawImage(i, x * LADO - x0, y * LADO - y0); } }
    if (!hubo) return null;
    g.fillStyle = "#d8202e"; g.strokeStyle = "#5e0610"; g.lineWidth = 1.5; g.beginPath(); g.arc(w / 2, h / 2 - 17, 10, Math.PI * .85, Math.PI * 2.15); g.lineTo(w / 2, h / 2); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(w / 2, h / 2 - 17, 4, 0, 7); g.fill();
    /* el nombre del lugar (en la grande) y de quién es el mapa: la licencia pide decirlo siempre */
    if (w > 500) { g.fillStyle = "rgba(16,18,22,.86)"; g.fillRect(0, h - 58, w, 58); g.fillStyle = "#fff"; g.font = "bold 25px Tahoma, sans-serif"; g.fillText("📍 " + (l.nombre || "Ubicación"), 16, h - 20, w - 210); }
    g.font = (w > 500 ? 14 : 9) + "px Tahoma, sans-serif"; g.textAlign = "right"; g.fillStyle = w > 500 ? "rgba(255,255,255,.8)" : "rgba(20,30,40,.85)"; g.fillText("© OpenStreetMap", w - (w > 500 ? 14 : 4), h - (w > 500 ? 22 : 4));
    return new Promise(ok => c.toBlob(ok, "image/jpeg", w > 500 ? .86 : .72));
  }
  return { deEvento, deTexto, tarjeta, activar, ver, elegir, crear, enlaceGoogle };
})();

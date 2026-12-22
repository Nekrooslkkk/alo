/* ALÓ! · cargas.js — cuando algo se demora, SE VE qué está pasando y cuánto falta (0.9, pedido de Vicente).
   Una sola escena para todas las cargas, como la ventana «Copiando archivos» de Windows Vista: de dónde sale, adónde va, las
   cosas volando entre los dos, y abajo la barra con lo que lleva de verdad. Nada de circulitos.
   Todo se mueve con transform y opacity (tarjeta de video): no pide nada al procesador, tampoco en un celu viejo.

   const c = Cargas.crear({ de: "pc", a: "celu", vuelan: ["wa", "ig"], titulo, nota });  caja.appendChild(c.el)
   c.poner({ hecho, total, unidad: "bytes"|"chats"|…, titulo, nota })     total 0 = todavía no se sabe
   c.listo()  c.falla(texto) */
"use strict";
const Cargas = (() => {
  let n = 0;
  /* los equipos, dibujados aquí mismo: monitor de la época, celular con botón físico, y la carpeta de siempre */
  const EQUIPOS = {
    pc: g => `<svg viewBox="0 0 96 88" aria-hidden="true"><defs><linearGradient id="${g}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a616b"/><stop offset=".5" stop-color="#1c1f24"/><stop offset=".52" stop-color="#0b0c0f"/><stop offset="1" stop-color="#2a2e35"/></linearGradient><linearGradient id="${g}b" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#7a1020"/><stop offset=".55" stop-color="#2a0209"/><stop offset="1" stop-color="#8c1626"/></linearGradient><linearGradient id="${g}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity=".04"/></linearGradient></defs>
      <path d="M36 68h24l4 12H32z" fill="url(#${g}a)"/><ellipse cx="48" cy="81" rx="25" ry="4.500" fill="url(#${g}a)" stroke="#000" stroke-width=".8"/><rect x="3" y="4" width="90" height="65" rx="5" fill="url(#${g}a)" stroke="#000"/><rect x="4.500" y="5.500" width="87" height="62" rx="4" fill="none" stroke="#fff" stroke-opacity=".25"/><rect x="9" y="10" width="78" height="50" fill="url(#${g}b)" stroke="#000"/><path d="M9 38c22-16 50 10 78-12" fill="none" stroke="#ffd36b" stroke-opacity=".75" stroke-width="1.200"/><path d="M9 45c26-14 46 8 78-8" fill="none" stroke="#8ff0ff" stroke-opacity=".7"/><path d="M9 10h78L52 32 9 40z" fill="url(#${g}c)"/><circle cx="48" cy="64.500" r="1.700" fill="#7cf06a"/></svg>`,
    celu: g => `<svg viewBox="0 0 54 88" aria-hidden="true"><defs><linearGradient id="${g}d" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9edf2"/><stop offset=".12" stop-color="#6b727c"/><stop offset=".5" stop-color="#23262b"/><stop offset=".88" stop-color="#6b727c"/><stop offset="1" stop-color="#d8dee6"/></linearGradient><linearGradient id="${g}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14305c"/><stop offset="1" stop-color="#061022"/></linearGradient><linearGradient id="${g}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9be7ff"/><stop offset=".48" stop-color="#2aa0ee"/><stop offset=".52" stop-color="#0a6cc4"/><stop offset="1" stop-color="#5fd0ff"/></linearGradient><clipPath id="${g}g"><rect x="6" y="13" width="42" height="56"/></clipPath></defs>
      <rect x="1.500" y="1.500" width="51" height="85" rx="8" fill="url(#${g}d)" stroke="#000"/><rect x="3.500" y="3.500" width="47" height="81" rx="6.500" fill="#090a0c"/><rect x="21" y="7" width="12" height="2" rx="1" fill="#6d747d"/><rect x="6" y="13" width="42" height="56" fill="url(#${g}e)"/><g clip-path="url(#${g}g)"><rect class="cp-nivel" x="6" y="13" width="42" height="56" fill="url(#${g}f)"/></g><path d="M6 13h42L18 69H6z" fill="#fff" opacity=".13"/><rect x="20" y="73" width="14" height="7" rx="2.500" fill="#15171b" stroke="#7d858f"/></svg>`,
    nube: g => `<svg viewBox="0 0 96 88" aria-hidden="true"><defs><radialGradient id="${g}h" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#e8fbff"/><stop offset=".35" stop-color="#67c7f5"/><stop offset=".75" stop-color="#1461b4"/><stop offset="1" stop-color="#04275a"/></radialGradient></defs><circle cx="48" cy="42" r="34" fill="url(#${g}h)" stroke="#03142c"/><g fill="none" stroke="#dff6ff" stroke-opacity=".55"><ellipse cx="48" cy="42" rx="14" ry="34"/><path d="M14 42h68M19 25h58M19 59h58"/></g><path d="M21 28c8-16 46-18 54-2-14-7-38-7-54 2z" fill="#fff" opacity=".6"/><ellipse cx="48" cy="81" rx="24" ry="3.500" fill="#000" opacity=".4"/></svg>`,
    carpeta: g => `<svg viewBox="0 0 96 88" aria-hidden="true"><defs><linearGradient id="${g}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b8"/><stop offset=".45" stop-color="#f6cd50"/><stop offset=".5" stop-color="#e2a91f"/><stop offset="1" stop-color="#f9dc7a"/></linearGradient></defs><path d="M8 20h26l6 8h48v46H8z" fill="#c98f16" stroke="#5e4205"/><rect x="16" y="22" width="60" height="42" fill="#fdfdf8" stroke="#8a8a80" transform="rotate(-3 46 42)"/><path d="M3 36h90l-6 42H9z" fill="url(#${g}i)" stroke="#5e4205"/><path d="M6 38.500h84l-2 14C60 46 36 46 8 53z" fill="#fff" opacity=".45"/></svg>`
  };
  const peso = b => (b < 1024 ? b + " B" : b < 1048576 ? Math.round(b / 1024) + " KB" : (b / 1048576).toFixed(b < 10485760 ? 1 : 0).replace(".", ",") + " MB");
  const tiempo = s => (s < 5 ? "ya casi" : s < 60 ? "quedan " + Math.ceil(s / 5) * 5 + " segundos" : s < 3600 ? (Math.ceil(s / 60) === 1 ? "queda 1 minuto" : "quedan " + Math.ceil(s / 60) + " minutos") : "queda más de una hora");

  function crear(o = {}) {
    const g = "cp" + (++n), vuelan = (o.vuelan && o.vuelan.length ? o.vuelan : ["alo", "wa", "ig", "tg"]).slice(0, 5), equipo = q => (EQUIPOS[q] || EQUIPOS.carpeta)(g + q);
    const el = nodo(`<div class="cp${o.clase ? " " + o.clase : ""}"><div class="cp-escena" aria-hidden="true"><span class="cp-eq">${equipo(o.de || "pc")}</span><span class="cp-camino">${vuelan.map((r, i) => `<i class="cp-x" style="--n:${i};--de:${vuelan.length}"><i class="cp-y">${icoRed(r, false)}</i></i>`).join("")}</span><span class="cp-eq cp-llega">${equipo(o.a || "celu")}</span></div>
      <b class="cp-tit"></b><span class="cp-nota"></span>
      <span class="vista-progreso det grande" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></span><span class="cp-pie"><span class="cp-van"></span><span class="cp-falta"></span></span></div>`);
    const barra = $(".vista-progreso", el), marcas = [], pon = (s, t) => { const x = $(s, el); if (t != null && x.textContent !== t) x.textContent = t; };
    let mayor = 0;
    function poner(x) {
      if (x.titulo != null) pon(".cp-tit", x.titulo);
      if (x.nota != null) pon(".cp-nota", x.nota);
      if (x.hecho == null) return;
      const sabe = x.total > 0, f = sabe ? Math.min(1, x.hecho / x.total) : 0;
      mayor = Math.max(f, x.reinicia ? 0 : mayor); /* la barra nunca se devuelve */
      barra.classList.toggle("det", sabe); barra.classList.toggle("lenta", !sabe);
      $("i", barra).style.width = sabe ? Math.max(2, mayor * 100) + "%" : "";
      if (sabe) barra.setAttribute("aria-valuenow", Math.round(mayor * 100)); else barra.removeAttribute("aria-valuenow");
      el.style.setProperty("--cp", sabe ? mayor.toFixed(3) : 0);
      const u = x.unidad === "bytes" ? peso(x.hecho) + " de " + peso(x.total) : x.hecho.toLocaleString("es-CL") + " de " + x.total.toLocaleString("es-CL") + (x.unidad ? " " + x.unidad : "");
      pon(".cp-van", sabe ? Math.round(mayor * 100) + " % · " + u : x.unidad === "bytes" && x.hecho > 0 ? peso(x.hecho) : "");
      /* cuánto falta, con lo que de verdad viene llegando en los últimos 20 segundos */
      const t = Date.now();
      marcas.push([t, x.hecho]); while (marcas.length > 2 && t - marcas[0][0] > 20000) marcas.shift();
      const dt = (t - marcas[0][0]) / 1000, dn = x.hecho - marcas[0][1];
      pon(".cp-falta", !sabe ? "" : x.hecho >= x.total ? "" : dt > 1.5 && dn > 0 ? tiempo((x.total - x.hecho) / (dn / dt)) : "calculando cuánto falta…");
    }
    const c = { el, poner, listo: t => { el.classList.add("lista"); poner({ hecho: 1, total: 1, titulo: t }); pon(".cp-van", "100 %"); pon(".cp-falta", ""); }, falla: t => { el.classList.add("mal"); pon(".cp-tit", t); pon(".cp-falta", ""); } };
    poner({ titulo: o.titulo || "", nota: o.nota || "", hecho: 0, total: 0 });
    return c;
  }
  return { crear, peso, tiempo };
})();

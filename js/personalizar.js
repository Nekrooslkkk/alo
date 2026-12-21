/* ALÓ! · personalizar.js — el fondo y el color de cada chat (0.7.6, pedido de Vicente).
   Los fondos están dibujados con CSS (no pesan nada y no son de nadie) o son una foto tuya. Encima va un velo del color del
   tema: así las letras se leen siempre. Un aspecto es { fondo, color, velo, foto }: foto es un mxc:// (con servidor: te sigue
   al celu) o "local" (sin servidor: queda en este equipo). Dónde se guarda lo decide app.js. */
"use strict";
const Personalizar = (() => {
  const FONDOS = {
    aurora: ["Aurora", "radial-gradient(70% 55% at 18% 12%,#1fd9a4 0%,transparent 70%),radial-gradient(75% 60% at 84% 26%,#2f8bff 0%,transparent 70%),radial-gradient(80% 60% at 50% 104%,#8a2be2 0%,transparent 72%),linear-gradient(180deg,#04243a,#0a1030)"],
    pradera: ["Pradera", "radial-gradient(90% 46% at 22% 112%,#3f9b1d 0 98%,transparent 100%),radial-gradient(120% 52% at 78% 118%,#6cc02e 0 98%,transparent 100%),radial-gradient(22% 8% at 26% 24%,#fff 0%,transparent 100%),radial-gradient(28% 9% at 68% 16%,#fff 0%,transparent 100%),radial-gradient(18% 6% at 82% 34%,rgba(255,255,255,.85) 0%,transparent 100%),linear-gradient(180deg,#1c6fd6 0%,#7dbdf5 62%,#d6efff 100%)"],
    burbujas: ["Burbujas", "radial-gradient(circle at 20% 78%,rgba(255,255,255,.75) 0 3%,rgba(255,255,255,.16) 3.4% 11%,rgba(255,255,255,.55) 11.6% 12%,transparent 12.4%),radial-gradient(circle at 76% 30%,rgba(255,255,255,.7) 0 2%,rgba(255,255,255,.14) 2.4% 15%,rgba(255,255,255,.5) 15.6% 16%,transparent 16.4%),radial-gradient(circle at 58% 88%,rgba(255,255,255,.6) 0 1%,rgba(255,255,255,.16) 1.4% 6%,rgba(255,255,255,.5) 6.4% 6.8%,transparent 7.2%),linear-gradient(160deg,#0fb8d8,#1fd08a 55%,#b7ec4e)"],
    rubi: ["Rubí", "linear-gradient(118deg,transparent 0 38%,rgba(255,255,255,.14) 38.2% 46%,transparent 46.2% 60%,rgba(255,255,255,.08) 60.2% 74%,transparent 74.2%),radial-gradient(80% 70% at 30% 20%,#ff3048 0%,transparent 70%),linear-gradient(160deg,#8d0a1c,#1c0206)"],
    atardecer: ["Atardecer", "radial-gradient(26% 20% at 50% 70%,#fff3b8 0%,#ffc14d 40%,transparent 100%),linear-gradient(180deg,#2a1a5e 0%,#8a2f7c 36%,#ef5a4c 62%,#ffb04d 74%,#5b2340 75%,#1c0f2c 100%)"],
    grilla: ["Año 2000", "linear-gradient(rgba(120,220,255,.34) 1px,transparent 1px) 0 0/28px 28px,linear-gradient(90deg,rgba(120,220,255,.34) 1px,transparent 1px) 0 0/28px 28px,radial-gradient(70% 60% at 70% 30%,#3a7bff 0%,transparent 75%),linear-gradient(150deg,#0a1c4a,#4a1f8a)"],
    noche: ["Noche", "radial-gradient(1.5px 1.5px at 22px 34px,#fff,transparent) 0 0/130px 118px,radial-gradient(1.5px 1.5px at 88px 76px,#cfe6ff,transparent) 0 0/130px 118px,radial-gradient(1px 1px at 58px 16px,#fff,transparent) 0 0/97px 83px,radial-gradient(12% 9% at 78% 17%,#fdf6d8 0 60%,rgba(253,246,216,.25) 66%,transparent 100%),linear-gradient(180deg,#050a24,#14285c 72%,#2b4a86)"]
  };
  /* color de tus mensajes: [claro, profundo] */
  const COLORES = { rubi: ["Rubí", "255,92,108", "196,16,40"], naranja: ["Naranja", "255,160,72", "214,92,8"], dorado: ["Dorado", "255,212,84", "190,134,8"], verde: ["Verde", "120,226,96", "38,142,30"],
    turquesa: ["Turquesa", "72,224,214", "8,136,144"], morado: ["Morado", "182,140,255", "104,52,206"], rosado: ["Rosado", "255,140,206", "206,40,132"], grafito: ["Grafito", "190,200,212", "92,104,118"] };
  const VELO = .5;
  const limpio = a => {
    if (!a || typeof a !== "object") return null;
    const r = {};
    if (FONDOS[a.fondo]) r.fondo = a.fondo; else if (a.fondo === "foto" && a.foto) { r.fondo = "foto"; r.foto = String(a.foto); }
    if (COLORES[a.color]) r.color = a.color;
    if (r.fondo) r.velo = Math.min(.9, Math.max(.1, Number(a.velo) || VELO));
    return r.fondo || r.color ? r : null;
  };
  /* pone el aspecto en un contenedor (el chat o la muestra); urlFoto(a) → la foto lista para mostrar, o una promesa */
  function aplicar(cont, aspecto, urlFoto) {
    const a = limpio(aspecto), st = cont.style, marca = JSON.stringify(a);
    ["--msjs", "--ac", "--ac2", "--yo", "--yo-borde"].forEach(v => st.removeProperty(v));
    cont.classList.toggle("con-fondo", !!(a && a.fondo));
    cont._aspecto = marca;
    if (!a) return;
    if (a.color) {
      const [, ac, ac2] = COLORES[a.color];
      st.setProperty("--ac", ac); st.setProperty("--ac2", ac2);
      st.setProperty("--yo", `linear-gradient(180deg,rgba(${ac},.5) 0%,rgba(${ac2},.46) 100%)`);
      st.setProperty("--yo-borde", `rgba(${ac},.75)`);
    }
    if (!a.fondo) return;
    const con = capa => st.setProperty("--msjs", `linear-gradient(rgba(var(--velo),${a.velo}),rgba(var(--velo),${a.velo})),${capa}`);
    if (a.fondo !== "foto") return con(FONDOS[a.fondo][1]);
    Promise.resolve(urlFoto ? urlFoto(a) : "").then(u => { if (u && cont._aspecto === marca) con(`url("${String(u).replace(/["\\\n]/g, "")}") center/cover no-repeat`); }).catch(() => {});
  }

  /* o = { nombre, aspecto, urlFoto, subirFoto(File) → Promise<foto>, alGuardar(aspecto, enTodos) → Promise } */
  function abrir(o) {
    let a = Object.assign({ velo: VELO }, limpio(o.aspecto) || {});
    Ventanas.abrir({ id: "personalizar", titulo: "Personalizar · " + o.nombre, icono: glifo("g-tema", ""), ancho: 520, alto: 640, clase: "v-personalizar", contenido: cuerpo => {
      cuerpo.innerHTML = `<div class="v-scroll pz">
        <div class="pz-muestra globos-chat" id="pzMuestra" aria-label="Así se va a ver">
          <div class="grupo"><div class="g-quien"><b>${esc(o.nombre)}</b> dice:</div><div class="g-msjs"><div class="burbuja"><span class="txt">Wena, ¿cómo quedó el chat?</span></div></div></div>
          <div class="grupo yo"><div class="g-quien"><b>Tú</b> dices:</div><div class="g-msjs"><div class="burbuja"><span class="txt">Así de bonito 😎</span></div></div></div></div>
        <h2 class="sec">Fondo</h2>
        <div class="pz-fondos" role="group" aria-label="Fondo">
          <button type="button" data-fondo=""><i class="pz-alo"></i><span>El de Aló!</span></button>
          ${Object.entries(FONDOS).map(([k, [n, css]]) => `<button type="button" data-fondo="${k}"><i style="background:${css}"></i><span>${n}</span></button>`).join("")}
          <button type="button" data-fondo="foto"><i class="pz-foto">${glifo("g-mas", "")}</i><span>Tu foto</span></button></div>
        <input type="file" id="pzFoto" accept="image/*" hidden>
        <label class="pz-velo" id="pzVeloC">Qué tan suave se ve<input type="range" id="pzVelo" min="10" max="90" step="5"></label>
        <h2 class="sec">Color de tus mensajes</h2>
        <div class="pz-colores" role="group" aria-label="Color de tus mensajes">
          <button type="button" data-color="" title="Azul Aero (el de siempre)" aria-label="Azul Aero (el de siempre)" style="--c:104,186,255;--c2:24,108,224"></button>
          ${Object.entries(COLORES).map(([k, [n, c, c2]]) => `<button type="button" data-color="${k}" title="${n}" aria-label="${n}" style="--c:${c};--c2:${c2}"></button>`).join("")}</div>
        <p class="nota" id="pzNota" role="status"></p></div>
        <div class="pz-pie"><label><input type="checkbox" id="pzTodos"> Usarlo en todos los chats</label><button type="button" class="btn-aero" id="pzGuardar">Guardar</button></div>`;
      const q = s => $(s, cuerpo), nota = q("#pzNota");
      const pintar = () => {
        aplicar(q("#pzMuestra"), a, o.urlFoto);
        $$("[data-fondo]", cuerpo).forEach(b => b.setAttribute("aria-pressed", (a.fondo || "") === b.dataset.fondo));
        $$("[data-color]", cuerpo).forEach(b => b.setAttribute("aria-pressed", (a.color || "") === b.dataset.color));
        q("#pzVeloC").hidden = !a.fondo; q("#pzVelo").value = Math.round(a.velo * 100); q("#pzVelo").style.setProperty("--v", ((a.velo * 100 - 10) / .8) + "%");
        if (a.fondo === "foto") Promise.resolve(o.urlFoto(a)).then(u => { if (u) { const i = q(".pz-foto"); i.style.backgroundImage = `url("${u}")`; i.classList.add("con"); } }).catch(() => {});
      };
      cuerpo.addEventListener("click", e => {
        const f = e.target.closest("[data-fondo]"), c = e.target.closest("[data-color]");
        if (f) {
          if (f.dataset.fondo === "foto") return q("#pzFoto").click();
          a.fondo = f.dataset.fondo || undefined; pintar();
        } else if (c) { a.color = c.dataset.color || undefined; pintar(); }
      });
      q("#pzVelo").addEventListener("input", e => { a.velo = e.target.value / 100; pintar(); });
      q("#pzFoto").addEventListener("change", async e => {
        const f = e.target.files[0]; e.target.value = "";
        if (!f) return;
        nota.textContent = "Preparando la foto…";
        try { a.foto = await o.subirFoto(f); a.fondo = "foto"; nota.textContent = ""; pintar(); } catch (er) { nota.textContent = "No se pudo usar esa foto: " + er.message; }
      });
      q("#pzGuardar").addEventListener("click", async () => {
        q("#pzGuardar").disabled = true;
        try { await o.alGuardar(limpio(a), q("#pzTodos").checked); Ventanas.cerrar("personalizar"); }
        catch (er) { q("#pzGuardar").disabled = false; nota.textContent = "No se pudo guardar: " + er.message; }
      });
      pintar();
    } });
  }
  return { abrir, aplicar, limpio, FONDOS, COLORES };
})();

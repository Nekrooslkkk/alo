/* ALÓ! · motor.js — Aló! completo adentro del celu, sin PC (0.9, pedido de Vicente: «donde lo abra va a funcionar»).
   El servidor de Aló! y los puentes corren en el mismo celular (Motor.java). Desde aquí se elige y se acompaña el cambio:
     - si ya usas Aló! con tu PC: se copia todo (servidor/copia.go) y después se conecta cada app en el celu, una vez;
     - si partes de cero: un nombre y listo, sin PC, sin direcciones ni códigos.
   Los chats de Aló! siguen reflejados con el PC (servidor/enlace.go): los dos quedan andando, cada uno por su lado. */
"use strict";
const Motor = (() => {
  const A = () => window.AloAndroid;
  const estado = () => { try { return JSON.parse(A().motor()); } catch (e) { return {}; } };
  const hay = () => !!(A() && typeof A().motor === "function");
  const puede = () => hay() && !!estado().puede;
  const AQUI = /^http:\/\/127\.0\.0\.1:\d+$/;
  const direccion = () => "http://127.0.0.1:" + (estado().puerto || 8008);
  const enUso = () => { const s = Matrix.sesion(); return hay() && !!s && AQUI.test(s.hs); };
  const espera = ms => new Promise(ok => setTimeout(ok, ms));
  const red = r => REDES[r] || Object.assign({}, REDES.otro, { nombre: (Puentes.deRed(r) || {}).nombre || "Otra app" });

  /* pedidos de administración al servidor de este celu (los hace la APK, con la llave que solo ella puede leer) */
  const pedidos = new Map();
  let nPedido = 0;
  function pedir(ruta, cuerpo) {
    window.AloMotor = (id, r) => { const f = pedidos.get(id); if (f) { pedidos.delete(id); let j = {}; try { j = JSON.parse(r); } catch (e) { /* vacío */ } f(j); } };
    return new Promise(ok => { const id = "p" + (++nPedido); pedidos.set(id, ok); setTimeout(() => { if (pedidos.delete(id)) ok({ errcode: "ALO_APAGADO" }); }, 25000); A().motorPedir(id, ruta, JSON.stringify(cuerpo || {})); });
  }
  const contesta = async () => { const r = await Matrix.probar(direccion()); return r.ok && r.alo ? r.alo : null; };

  /* lo baja (una vez) y espera a que conteste, contando cómo va */
  async function encender(c) {
    let e = estado();
    if (!e.instalado) c.poner({ titulo: "Poniendo Aló! completo en este celu", nota: "Es una sola vez.", hecho: 0, total: 0 });
    A().motorPartir();
    const desde = Date.now();
    let quieto = Date.now(), ultimo = -1;
    for (;;) {
      await espera(250);
      e = estado();
      if (e.falla && !e.bajando && !e.instalado) throw new Error("No se pudo bajar: " + e.falla);
      if (e.bajando) { if (e.hecho !== ultimo) { ultimo = e.hecho; quieto = Date.now(); } c.poner({ hecho: e.hecho || 0, total: e.total || 0, unidad: "bytes" }); if (Date.now() - quieto > 90000) throw new Error("La descarga se quedó pegada. Revisa internet y prueba de nuevo."); continue; }
      if (e.instalado) {
        c.poner({ titulo: "Encendiendo Aló! en este celu", nota: "", hecho: 0, total: 0 });
        if (e.vivo && await contesta()) return;
        if (Date.now() - quieto > 60000) throw new Error("Aló! no partió en este celu." + (e.falla ? " " + e.falla : ""));
      } else if (Date.now() - desde > 20000 && !e.bajando) throw new Error("No hay internet para bajar lo que falta.");
    }
  }

  const FASES = { preparando: ["Tu PC está juntando tus cosas", ""], chats: ["Copiando tus mensajes", ""], puentes: ["Copiando tus apps", ""], guardando: ["Guardando en este celu", ""], lista: ["¡Listo!", ""] };
  /* copia todo del PC y se queda usando el servidor de este celu, con la misma sesión y los mismos chats */
  async function traer(c, sesion) {
    const dir = (Almacen.leer("direcciones", {}) || {}).direcciones || [];
    let r = await pedir("traer", { hs: sesion.hs, token: sesion.token, dispositivo: sesion.dispositivo, direcciones: [...new Set([sesion.hs].concat(dir))].filter(x => !AQUI.test(x)) });
    if (r.errcode) throw new Error(r.error || "No se pudo empezar la copia.");
    let antes = "";
    for (;;) {
      await espera(300);
      r = await pedir("copia");
      if (r.fase === "falla") throw new Error(String(r.error || "se cortó la copia").replace(/^./, x => x.toUpperCase()));
      if (r.errcode || r.fase === "lista" || !r.fase) break; /* se está reiniciando con lo copiado */
      const f = FASES[r.fase] || FASES.chats;
      if (r.fase !== antes) { antes = r.fase; c.poner({ hecho: 0, total: 0, reinicia: true }); }
      c.poner({ titulo: f[0] + (["puentes", "preparando"].includes(r.fase) && r.que ? ": " + r.que : ""), nota: r.eventos ? r.eventos.toLocaleString("es-CL") + " mensajes de " + r.chats + " chats" : "", hecho: r.hecho || 0, total: r.total || 0, unidad: r.fase === "preparando" ? "" : "bytes" });
    }
    c.poner({ titulo: "Abriendo tus chats en este celu", nota: "", hecho: 1, total: 1 });
    for (let i = 0; i < 160; i++) { await espera(250); if (await contesta()) { await espera(400); if (await contesta()) return; } }
    throw new Error("Se copió, pero Aló! no volvió a partir. Cierra y abre la app.");
  }

  /* 0.9.12.1 · para no acordarse recién cuando el PC está lejos: con el PC a la mano se ofrece traer Aló! completo a este celu (dos veces como mucho) */
  function ofrecer() {
    if (!puede() || enUso() || !Matrix.sesion() || !Matrix.conectado() || document.visibilityState !== "visible") return; const o = Almacen.leer("ofrecidoMotor", { n: 0, t: 0 }); if (o.n >= 2 || Date.now() - o.t < 5 * 86400000) return;
    Almacen.escribir("ofrecidoMotor", { n: o.n + 1, t: Date.now() }); App.toast({ id: "motor", titulo: "Que Aló! no dependa de tu PC", texto: "Ahora que tu PC está prendido, copio todo a este celu y queda funcionando solo. Son unos minutos: toca aquí.", dura: 20000, alClick: abrir });
  }

  /* ---------- la ventana ---------- */
  const ICO = () => glifo("g-celu", "");
  function abrir() {
    if (enUso()) return abrirEstado();
    const ses = Matrix.sesion(), e = estado();
    Ventanas.abrir({ id: "motor", titulo: "Aló! sin el PC", icono: ICO(), ancho: 470, alto: 560, sinMax: true, redimensionable: false, contenido: cuerpo => {
      if (!e.puede) { cuerpo.innerHTML = `<div class="mt"><p>${hay() ? "Este celular es de un tipo que todavía no puede llevar Aló! completo adentro (hace falta uno de 64 bits, de los últimos 8 o 9 años)." : "Actualiza la app de Aló! para poder usarlo sin el PC."}</p></div>`; return; }
      const c = Cargas.crear({ de: "pc", a: "celu", vuelan: redesMias(), titulo: "Tu Aló! se muda a tu bolsillo" });
      cuerpo.innerHTML = '<div class="mt"></div>';
      const m = cuerpo.firstElementChild;
      m.appendChild(c.el); c.el.classList.add("quieta");
      m.insertAdjacentHTML("beforeend", `<ul class="mt-lista"><li>Funciona con el PC apagado, en la micro o donde sea.</li><li>Se copian tus chats, tus archivos y tu correo.</li><li>Después entras en WhatsApp y las demás aquí, una vez: te las dejo listas para tocar.</li></ul>
        <div class="le-error" role="alert"></div><div class="le-botones"><button type="button" class="btn-aero" data-m="ya">Traer todo a este celu</button></div><p class="nota">Tu PC sigue igual, con lo suyo. Deja Aló! abierto en los dos hasta que termine.</p>`);
      $('[data-m="ya"]', m).onclick = async ev => {
        ev.target.disabled = true; $(".le-error", m).textContent = "";
        c.el.classList.remove("quieta", "mal"); m.classList.add("va");
        try {
          await encender(c); await traer(c, ses);
          Almacen.escribir("pcDeAntes", ses.hs); Matrix.mudar(direccion()); Almacen.escribir("servidor", direccion()); Almacen.escribir("falta", redesMias()); Almacen.escribir("faltaOculta", false); Almacen.escribir("recienMudado", true);
          c.listo("Tu Aló! ya vive en este celu"); Sonido.tocar("conectar");
          await espera(1300); Ventanas.cerrar("motor"); App.avisosCelu(); /* la app se abre de nuevo, ya con tus chats: lo que falta por conectar queda arriba de la lista (alPartir) */
        } catch (er) {
          m.classList.remove("va"); c.falla("No se terminó"); $(".le-error", m).textContent = er.message; ev.target.disabled = false; ev.target.textContent = "Probar de nuevo";
        }
      };
    } });
  }
  const redesMias = () => { const l = ((Puentes.datos() || {}).puentes || []).filter(p => (p.cuentas || []).length).map(p => p.red); return l.length ? l : Almacen.leer("redesMias", []); };

  /* ---------- lo que queda: conectar cada app en este celu ----------
     0.9.12.4 · esto dejó a Vicente AFUERA de su propia app: era una ventana que se abría sola en cada inicio, tapaba toda la pantalla, y mostraba una barra en 3 % que parecía estar
     conectando sola y no se movía nunca. Ahora es una fila arriba de la lista: tus chats siempre se ven, y se abre solo si la tocas (prueba_mudanza.js) */
  const conCuenta = r => ((Puentes.deRed(r) || {}).cuentas || []).length > 0;
  const porConectar = () => (hay() && enUso() && Puentes.hay() && !Almacen.leer("faltaOculta", false) ? pendientes() : []);
  function pendientes() {
    const l = Almacen.leer("falta", []) || [], q = l.filter(r => r !== "alo" && Puentes.deRed(r) && !conCuenta(r));
    if (Puentes.hay() && q.length !== l.length) Almacen.escribir("falta", q); return q;
  }
  function alPartir() {
    if (!hay() || !enUso()) return; const recien = Almacen.leer("recienMudado", false); Almacen.escribir("recienMudado", false);
    Puentes.cargar().then(() => { App.refrescarPuentes(); if (recien && porConectar().length) App.toast({ id: "motor", titulo: "Tu Aló! ya vive en este celu", texto: "Tus chats están todos. Para que lleguen los nuevos, conecta tus apps aquí: toca y te guío.", dura: 15000, alClick: faltan }); });
  }
  const COMO = { wa: "Te doy un código y lo pegas en WhatsApp", ig: "Con tu usuario y contraseña", fb: "Con tu correo y contraseña", tg: "Te llega un código a Telegram" };
  function faltan() {
    const l = pendientes(); if (!l.length) return;
    Ventanas.abrir({ id: "faltan", titulo: "Conecta tus apps en este celu", icono: ICO(), ancho: 440, alto: 460, sinMax: true, redimensionable: false, contenido: cuerpo => {
      const pintar = () => {
        const q = l.map(r => ({ r, ok: conCuenta(r) })), hechas = q.filter(x => x.ok).length, h = `<div class="mt"><p class="mt-intro">Tus chats ya están aquí. Para que lleguen los nuevos, entra <b>una vez</b> en cada una. Tiene que ser contigo: cada app pide que seas tú.</p>
          <div class="mt-apps">${q.map(x => `<button type="button" class="mt-app${x.ok ? " ok" : ""}" data-r="${x.r}" style="--rc:${red(x.r).rc}">${icoRed(x.r, false)}<b>${esc(red(x.r).nombre)}<small>${x.ok ? "Lista" : COMO[x.r] || ""}</small></b><span>${x.ok ? "✓" : "Conectar"}</span></button>`).join("")}</div>
          <div class="le-botones"><button type="button" class="btn-aero" data-m="chats">Ver mis chats</button></div></div>`;
        if (cuerpo._h !== h) { cuerpo._h = h; cuerpo.innerHTML = h; }
        if (hechas === q.length) { Almacen.escribir("falta", []); App.refrescarPuentes(); setTimeout(() => Ventanas.cerrar("faltan"), 1500); }
      };
      cuerpo.onclick = e => { if (e.target.closest("[data-m]")) return Ventanas.cerrar("faltan"); const b = e.target.closest("[data-r]"); if (b && !b.classList.contains("ok")) Puentes.asistente(b.dataset.r); };
      pintar();
      const t = setInterval(() => { if (!cuerpo.isConnected) return clearInterval(t); Puentes.cargar().then(pintar).catch(() => {}); }, 3000);
    } });
  }
  /* ¿y si el celu no puede? Siempre hay vuelta atrás: la sesión es la misma en los dos */
  const pcDeAntes = () => Almacen.leer("pcDeAntes", "") || ((Puentes.datos() || {}).enlace || {}).hs || "";
  function volverAlPC() { const hs = pcDeAntes(); if (!hs || !Matrix.sesion()) return false; try { A().motorParar(); } catch (e) { /* ya estaba parado */ } Almacen.escribir("servidor", hs); Almacen.escribir("falta", []); Matrix.mudar(hs); return true; }

  /* ---------- ya vive aquí: cómo está ---------- */
  function abrirEstado() {
    Ventanas.abrir({ id: "motor", titulo: "Aló! en este celu", icono: ICO(), ancho: 440, alto: 420, sinMax: true, redimensionable: false, contenido: async cuerpo => {
      cuerpo.innerHTML = '<div class="mt"><p class="nota">Mirando cómo está…</p></div>';
      let en = null; try { en = (await Matrix.alo("GET", "/_alo/enlace")).enlace; } catch (e) { /* se muestra sin eso */ }
      if (en && en.hs) Almacen.escribir("pcDeAntes", en.hs); const quedan = pendientes();
      let bat = {}; try { bat = JSON.parse(A().avisosEstado()); } catch (e) { /* nada */ }
      const fila = (ok, t, s, b) => `<div class="mt-fila ${ok ? "ok" : "ojo"}"><i></i><div><b>${t}</b><small>${s}</small></div>${b || ""}</div>`;
      cuerpo.innerHTML = `<div class="mt">${fila(true, "Todo corre en este celu", "WhatsApp y las demás se conectan desde aquí. El PC puede estar apagado.")}
        ${fila(!!bat.bateria, bat.bateria ? "Android lo deja trabajar" : "El ahorro de batería lo puede cortar", bat.bateria ? "Los mensajes llegan con la pantalla apagada." : "Dile a Android que lo deje atento.", bat.bateria ? "" : '<button type="button" class="btn-aero" data-m="bateria">Permitir</button>')}
        ${en ? fila(en.conectado, en.conectado ? "Al día con tu PC" : "Tu PC está apagado o lejos", (en.conectado ? "Los chats de Aló! se ven igual en los dos." : "Los chats de Aló! se juntan solos cuando vuelva.") + " Las fotos y videos viejos se traen cuando los miras, para no llenarte el celu.") : ""}
        <div class="le-botones">${quedan.length ? '<button type="button" class="btn-aero" data-m="faltan">Conectar mis apps</button>' : ""}${pcDeAntes() ? '<button type="button" class="btn" data-m="pc">Volver a usar mi PC</button>' : ""}</div></div>`;
      cuerpo.onclick = ev => { const b = ev.target.closest("[data-m]"); if (!b) return; if (b.dataset.m === "bateria") return A().avisosAjustes("bateria"); if (b.dataset.m === "pc") { if (confirm("¿Usar Aló! con tu PC otra vez? Lo de este celu queda guardado, y el PC tiene que estar prendido.")) { b.disabled = true; b.textContent = "Volviendo…"; volverAlPC(); } return; } Ventanas.cerrar("motor"); faltan(); };
    } });
  }

  /* ---------- partir de cero: solo tu nombre ---------- */
  async function pintarNuevo(o) {
    const p = o.panel;
    p.innerHTML = `<form class="le-caja mt-nuevo"><b class="le-tit">¿Cómo te llamas?</b><div class="lg-fila"><input type="text" id="mtNombre" maxlength="30" autocomplete="given-name" aria-label="Tu nombre" placeholder="Tu nombre"><button class="flecha" type="submit" aria-label="Entrar">${glifo("g-flecha", "")}</button></div><div class="le-error" role="alert"></div><div class="le-enlaces"><button type="button" class="lg-modo" data-volver>Volver</button></div></form>`;
    $("[data-volver]", p).onclick = () => o.modo("buscar");
    $("form", p).onsubmit = async ev => {
      ev.preventDefault();
      const nombre = $("#mtNombre", p).value.trim(), mal = t => { $(".le-error", p).textContent = t; };
      if (nombre.length < 2) return mal("Escribe tu nombre.");
      const f = $("form", p); f.hidden = true;
      const c = Cargas.crear({ de: "nube", a: "celu" }); p.appendChild(c.el);
      try {
        await encender(c);
        const r = await pedir("nueva", { nombre });
        if (!r.access_token) throw new Error(r.error || "No se pudo crear tu cuenta.");
        c.listo("¡Listo, " + nombre + "!"); await espera(700);
        await o.entrarCon(direccion(), r);
      } catch (er) { c.el.remove(); f.hidden = false; mal(er.message); }
    };
    $("#mtNombre", p).focus();
  }

  /* si la app parte y su servidor es el de este celu, que esté andando (Android lo pudo haber cerrado) */
  function despertar() { if (hay() && enUso() && !estado().vivo) A().motorPartir(); }

  return { hay, puede, enUso, estado, ofrecer, abrir, faltan, porConectar, alPartir, volverAlPC, pcDeAntes, pintarNuevo, despertar, direccion };
})();

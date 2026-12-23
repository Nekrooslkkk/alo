/* ALÓ! · invitar.js — invitar a alguien a Aló! desde su chat (0.9.6, pedido de Vicente). Contraparte de servidor/invitar.go.
   Se manda un enlace por la misma app por la que hablan. Lo abre, escribe su nombre y queda adentro, con su cuenta y un chat contigo. Cuando entra,
   te avisa y su chat nuevo queda unido con el de siempre (js/unir.js): la conversación es la misma, y puede salir por Aló!. */
"use strict";
const Invitar = (() => {
  const WEB = "https://nekrooslkkk.github.io/alo/";
  const enlace = c => WEB + "?inv=" + c.replace(/(.{4})(?=.)/g, "$1-"), nom = ch => ((App._S.contactos[ch.contacto] || {}).nombre || "").trim(), corto = t => t.split(" ")[0].replace(/[^\p{L}\p{N}'-]/gu, "");
  const texto = (n, c) => `${n ? "¡" + n + "! " : ""}Te invito a Aló! 📞 Ahí tengo todos mis chats juntos, y podemos hablar directo. Toca el enlace y escribe tu nombre, no hay que instalar nada:\n${enlace(c)}\n(Sirve una vez y dura 3 días.)`;
  function abrir(chatId) {
    const ch = App._S.chats[chatId]; if (!ch) return; const n = nom(ch), app = (REDES[ch.red] || REDES.otro).nombre;
    Ventanas.abrir({ id: "invitar", titulo: "Invitar a " + (n || "alguien") + " a Aló!", icono: glifo("g-cuentas", ""), ancho: 460, alto: 520, sinMax: true, contenido: async c => {
      c.innerHTML = '<div class="v-scroll iv"><span class="vista-progreso lenta"><i></i></span><p class="nota">Preparando el enlace…</p></div>'; let i;
      try { i = await Matrix.alo("POST", "/_alo/invitados", { para: n, red: ch.red, chat: chatId }); }
      catch (e) { c.innerHTML = `<div class="v-scroll iv"><p class="nota">⚠ ${esc(e.status === 404 ? "Tu servidor se está actualizando: prueba en un rato." : e.message)}</p></div>`; return; }
      c.innerHTML = `<div class="v-scroll iv"><div class="iv-cab">${avatarHtml(App._S.contactos[ch.contacto] || {}, 54, { punto: false, titulo: false })}<span class="iv-va" aria-hidden="true">➜</span><img src="img/logo-chico.svg" alt=""></div>
        <p>Le llega esto por <b>${esc(app)}</b>. Cámbialo como quieras (deja el enlace):</p><textarea class="iv-txt" rows="7" aria-label="El mensaje">${esc(texto(corto(n), i.codigo))}</textarea>
        <div class="pt-acciones"><button type="button" class="btn-aero" data-i="mandar">Mandar por ${esc(app)}</button><button type="button" class="btn" data-i="copiar">Copiar</button></div>
        <ul class="iv-luego"><li>Entra con <b>su propia cuenta</b>: no ve nada tuyo.</li><li>Cuando entre te aviso, y su chat de Aló! queda unido a este.</li><li>Tu PC tiene que estar prendido cuando abra el enlace.</li></ul></div>`;
      c.onclick = async e => { const b = e.target.closest("[data-i]"); if (!b) return; const t = $("textarea", c).value.trim(); if (b.dataset.i === "copiar") { try { await navigator.clipboard.writeText(t); b.textContent = "Copiado ✓"; } catch (er) { $("textarea", c).select(); } return; } if (!t.includes("inv=")) return App.toast({ titulo: "Falta el enlace", texto: "Sin el enlace no va a poder entrar." }); Ventanas.cerrar("invitar"); App.enviarMensaje(chatId, { texto: t }); App.toast({ titulo: "Invitación mandada", texto: "Cuando " + (corto(n) || "esa persona") + " entre, te aviso.", red: ch.red, dura: 4500 }); };
    } });
  }
  /* ¿entró alguno? Se mira al partir, cada unos minutos y cuando te escribe alguien nuevo por Aló! */
  let mirando = false;
  async function revisar() {
    if (mirando || !Matrix.sesion() || !Matrix.listo()) return; mirando = true;
    try {
      const vistos = new Set(Almacen.leer("invitadosVistos", [])), r = await Matrix.alo("GET", "/_alo/invitados");
      for (const i of (r.invitados || []).filter(x => x.usuario && !vistos.has(x.codigo))) {
        const suyo = Object.values(App._S.chats).find(c => c.red === "alo" && (App._S.contactos[c.contacto] || {}).usuario === i.usuario), id = suyo ? suyo.id : await Matrix.chatCon(i.usuario); if (!App._S.chats[id]) continue;
        vistos.add(i.codigo); Almacen.escribir("invitadosVistos", [...vistos].slice(-200)); if (i.chat && App._S.chats[i.chat] && !Unir.misma(i.chat, id)) Unir.unir(i.chat, id, true);
        Sonido.tocar("conectar"); App.toast({ titulo: "¡" + (corto(i.para || "") || "Tu amigo") + " ya está en Aló!", texto: i.chat ? "Su chat quedó unido al de siempre: elige por dónde sale en «Se envía por»." : "Tócame para saludarle.", dura: 15000, red: "alo", alClick: () => App.abrirChat(id) });
      }
    } catch (e) { /* servidor de antes, o no eres quien invita */ } finally { mirando = false; }
  }
  return { abrir, revisar, texto, enlace };
})();

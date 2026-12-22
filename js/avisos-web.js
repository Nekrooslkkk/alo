/* ALÓ! · avisos-web.js — que te avise con Aló! cerrado en el iPhone y en el navegador (0.9.1). El permiso se pide una vez y con un toque tuyo
   (iOS solo deja pedirlo en la app de la pantalla de inicio). Los avisos llegan cifrados: servidor/push.go los manda, sw.js los abre. */
"use strict";
const AvisosWeb = (() => {
  const CFG = window.ALO_CONFIG || {};
  const puede = () => !CFG.nativo && !!Matrix.sesion() && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;
  const deB64 = t => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const activos = async () => { if (!puede() || Notification.permission !== "granted") return false; const r = await navigator.serviceWorker.ready; return !!(await r.pushManager.getSubscription()); };
  const oculto = () => !!(typeof Candado !== "undefined" && Candado.puesto && Candado.puesto());
  async function mandar(s) { const j = s.toJSON(); await Matrix.alo("PUT", "/_alo/push", { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth }, oculto: oculto() }); }
  async function activar() { /* siempre desde un toque de la persona */
    if (await Notification.requestPermission() !== "granted") throw new Error("Quedaron apagados. En el iPhone se prenden en Ajustes ▸ Notificaciones ▸ Aló!.");
    const r = await navigator.serviceWorker.ready, { clave } = await Matrix.alo("GET", "/_alo/push");
    let s = await r.pushManager.getSubscription();
    if (s && s.options && s.options.applicationServerKey && String(new Uint8Array(s.options.applicationServerKey)) !== String(deB64(clave))) { await s.unsubscribe(); s = null; } /* era de otro PC */
    s = s || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deB64(clave) });
    await mandar(s); Almacen.escribir("avisosWeb", true);
  }
  async function apagar() { const r = await navigator.serviceWorker.ready, s = await r.pushManager.getSubscription(); if (s) await s.unsubscribe(); Almacen.escribir("avisosWeb", false); await Matrix.alo("DELETE", "/_alo/push").catch(() => {}); }
  /* al abrir: iOS a veces cambia la dirección de los avisos sin decir nada; se manda la de ahora */
  async function alDia() { if (!Almacen.leer("avisosWeb", false) || !(await activos())) return; const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) await mandar(s).catch(() => {}); }
  function iniciar() {
    if (CFG.nativo || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.addEventListener("message", e => { const d = e.data || {}; if ("abrirSala" in d && d.abrirSala) abrir(d.abrirSala); });
    const q = new URLSearchParams(location.search).get("sala"); if (q) { history.replaceState(null, "", location.pathname); abrir(q); }
    document.addEventListener("visibilitychange", () => {
      if (!Matrix.sesion() || !Almacen.leer("avisosWeb", false)) return;
      if (document.visibilityState === "hidden") Matrix.alo("POST", "/_alo/push/fondo", {}).catch(() => {});
      else if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
    });
    setTimeout(alDia, 9000);
  }
  function abrir(sala) { let n = 0; const p = () => { if (window.aloAbrirChat && App._S.chats["mx:" + sala]) window.aloAbrirChat("mx:" + sala); else if (n++ < 60) setTimeout(p, 500); }; p(); }
  return { puede, activos, activar, apagar, alDia, iniciar };
})();

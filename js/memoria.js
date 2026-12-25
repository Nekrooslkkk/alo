/* ALÓ! · memoria.js — tus chats quedan guardados en este equipo (0.9.12.1, pedido de Vicente: «que cargue todo sin el PC»). Con el PC apagado o lejos, Aló! abre
   igual, con tus últimos chats, y lo que escribas sale solo cuando vuelva. Se guarda lo justo: los 160 chats más nuevos, con sus últimos 25 mensajes y sus fotos de
   perfil. Va cifrado con una llave que vive en este equipo y que ni Aló! puede sacar (WebCrypto, no exportable). Cerrar sesión lo borra todo.
   En el PC del servidor, y con Aló! completo adentro del celu, no hace falta: el servidor está ahí mismo. */
"use strict";
const Memoria = (() => {
  const SALAS = 160, FOTOS = 400, codifica = new TextEncoder(), lee = new TextDecoder();
  let base = null;
  const hay = () => { try { return !!(self.indexedDB && self.crypto && crypto.subtle); } catch (e) { return false; } };
  const de = p => new Promise((ok, no) => { p.onsuccess = () => ok(p.result); p.onerror = () => no(p.error); });
  function abrir() {
    if (!hay()) return Promise.reject(new Error("sin memoria"));
    return base || (base = new Promise((ok, no) => { const r = indexedDB.open("alo-memoria", 1); r.onupgradeneeded = () => { r.result.createObjectStore("cosas", { keyPath: "k" }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error("ocupada")); }).then(async db => {
      let l = await de(db.transaction("cosas").objectStore("cosas").get("llave"));
      if (!l) { l = { k: "llave", llave: await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]) }; await de(db.transaction("cosas", "readwrite").objectStore("cosas").put(l)); }
      return { db, llave: l.llave };
    }).catch(e => { base = null; throw e; }));
  }
  async function cerrar(llave, k, t, bytes) { const iv = crypto.getRandomValues(new Uint8Array(12)); return { k, t, iv, d: await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: codifica.encode(k) }, llave, bytes) }; }
  const destapar = (llave, r) => crypto.subtle.decrypt({ name: "AES-GCM", iv: r.iv, additionalData: codifica.encode(r.k) }, llave, r.d);
  const rango = p => IDBKeyRange.bound(p, p + "\uffff");
  /* cosas: [[clave, hora, objeto]] */
  async function guardar(cosas) {
    const { db, llave } = await abrir(), l = []; for (const [k, t, o] of cosas) l.push(await cerrar(llave, k, t, codifica.encode(JSON.stringify(o))));
    await new Promise((ok, no) => { const tx = db.transaction("cosas", "readwrite"), s = tx.objectStore("cosas"); l.forEach(x => s.put(x)); tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error || new Error("no cupo")); });
  }
  /* todo lo guardado de esta persona, del chat más nuevo al más viejo; si es de otra, se borra */
  async function leer(usuario) {
    const { db, llave } = await abrir(), g = await de(db.transaction("cosas").objectStore("cosas").get("general")); if (!g) return null;
    const general = JSON.parse(lee.decode(await destapar(llave, g))); if (general.usuario !== usuario) { await borrar(); return null; }
    const l = (await de(db.transaction("cosas").objectStore("cosas").getAll(rango("s:")))).sort((a, b) => b.t - a.t), sobran = l.splice(SALAS);
    if (sobran.length) { const s = db.transaction("cosas", "readwrite").objectStore("cosas"); sobran.forEach(x => s.delete(x.k)); }
    const salas = []; for (const x of l) try { salas.push(JSON.parse(lee.decode(await destapar(llave, x)))); } catch (e) { /* una mala no se lleva a las demás */ }
    return { general, salas };
  }
  async function olvidar(claves) { const { db } = await abrir(), s = db.transaction("cosas", "readwrite").objectStore("cosas"); claves.forEach(k => s.delete(k)); }
  async function foto(mxc) { const { db, llave } = await abrir(), r = await de(db.transaction("cosas").objectStore("cosas").get("f:" + mxc)); return r ? new Blob([await destapar(llave, r)], { type: r.tipo || "image/jpeg" }) : null; }
  let nuevas = 0;
  async function guardarFoto(mxc, blob) {
    if (blob.size > 60000) return; const { db, llave } = await abrir(), r = await cerrar(llave, "f:" + mxc, Date.now(), await blob.arrayBuffer()); r.tipo = blob.type; await de(db.transaction("cosas", "readwrite").objectStore("cosas").put(r));
    if (++nuevas % 40 === 0) { const s = db.transaction("cosas", "readwrite").objectStore("cosas"), k = await de(s.getAllKeys(rango("f:"))); k.slice(0, Math.max(0, k.length - FOTOS)).forEach(x => s.delete(x)); }
  }
  async function borrar() { if (!hay()) return; const b = base; base = null; try { if (b) (await b).db.close(); } catch (e) { /* no se había abierto */ } await new Promise(ok => { const r = indexedDB.deleteDatabase("alo-memoria"); r.onsuccess = r.onerror = r.onblocked = ok; }); }
  return { SALAS, hay, guardar, leer, olvidar, foto, guardarFoto, borrar };
})();

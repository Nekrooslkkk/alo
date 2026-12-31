// ALÓ! · test/reloj.js — corre cualquier prueba con otra fecha: adelanta el reloj de la prueba y el de cada página que abra (0.9.14.2).
// Uso: CUANDO=2027-01-01T11:30:00-03:00 bash scripts/suites.sh ui estudio mapa      o      CUANDO=… node -r ./test/reloj.js test/prueba_ui.js
// Nació la víspera de Año Nuevo: «Tu año en Aló!» iba a amanecer vacío. El servidor de Aló! sigue con la hora de verdad, y los hilos (el cerebro del mapa) también.
"use strict";
const Module = require("module"), cuando = process.env.CUANDO;
if (cuando) {
  const poner = q => { const D = Date, mas = new D(q).getTime() - D.now(); globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + mas); } static now() { return D.now() + mas; } }; };
  poner(cuando); const cargar = Module._load, con = async (x, f) => { const y = await x; await y.addInitScript(f, cuando); return y; };
  Module._load = function (n, ...r) {
    const m = cargar.call(this, n, ...r); if (n !== "playwright" || m.conReloj) return m; m.conReloj = true;
    const c = m.chromium, abre = c.launch.bind(c), fija = c.launchPersistentContext.bind(c); c.launchPersistentContext = (...a) => con(fija(...a), poner);
    c.launch = async (...a) => { const b = await abre(...a), ctx = b.newContext.bind(b), pag = b.newPage.bind(b); b.newContext = (...x) => con(ctx(...x), poner); b.newPage = (...x) => con(pag(...x), poner); return b; };
    return m;
  };
}

/* ALÓ! · scripts/mapa/ubicar.js — pone en el mapa una lista de direcciones, con el mismo buscador de la app. Lo usa scripts/mapa/lugares.py para las cadenas
   que publican sus locales sin coordenadas.   node scripts/mapa/ubicar.js < lista.json > con_lugar.json   (lista: ["Av. X 123, Comuna", …] → [[lat, lon] | null, …]) */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), R = path.join(__dirname, "../..");
const leer = u => { const b = fs.readFileSync(path.join(R, "mapa", u.replace("x:/", ""))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
globalThis.self = globalThis; globalThis.fetch = async u => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => JSON.parse(new TextDecoder().decode(leer(u))), body: new Blob([leer(u)]).stream() });
["guardado", "feriados", "autos", "calles", "motor", "direcciones", "hilo"].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(R, "js/mapa", f + ".js"), "utf8"), f));
(async () => {
  const H = HiloMapa.HACE, o = []; await H.empezar({ base: "x:/" });
  for (const d of JSON.parse(fs.readFileSync(0, "utf8"))) { const l = await H.buscar({ q: d.replace(/#|N[°º]/g, " ").replace(/\s+/g, " ") }), x = l.find(y => y.ok === "exacta" || y.ok === "cerca"); o.push(x ? [x.lat, x.lon, x.ok] : null); }
  process.stdout.write(JSON.stringify(o));
})();

// ALÓ! · test/buzon.js — un buzón de mentira con lo que Aló! usa de ntfy: POST /tema, GET /t1,t2/json y GET /tema/sse. Uso: require('./buzon')(puerto)
"use strict";
module.exports = puerto => {
  const oyen = new Set(), vistos = [];
  const s = require('http').createServer((q, r) => {
    r.setHeader('Access-Control-Allow-Origin', '*'); r.setHeader('Access-Control-Allow-Headers', '*');
    if (q.method === 'OPTIONS') return r.end();
    const ruta = q.url.split('?')[0].slice(1);
    if (q.method === 'POST') { let b = ''; q.on('data', x => { b += x; }); return q.on('end', () => { vistos.push(b); const m = JSON.stringify({ event: 'message', topic: ruta, message: b }); oyen.forEach(o => { if (o.temas.includes(ruta)) o.r.write(o.sse ? 'data: ' + m + '\n\n' : m + '\n'); }); r.end('{}'); }); }
    const [t, como] = ruta.split('/'), o = { temas: t.split(','), sse: como === 'sse', r }; r.setHeader('Content-Type', o.sse ? 'text/event-stream' : 'application/x-ndjson');
    r.write(o.sse ? 'event: open\ndata: {}\n\n' : '{"event":"open"}\n'); oyen.add(o); q.on('close', () => oyen.delete(o));
  }).listen(puerto, '127.0.0.1');
  return { vistos, cerrar: () => { oyen.forEach(o => o.r.destroy()); s.close(); } };
};

/* ALÓ! · qr.js — dibuja códigos QR (los de WhatsApp y Telegram para vincular) sin internet ni librerías de afuera.
   Sigue la norma del código QR (ISO/IEC 18004): modo bytes (UTF-8), corrección de errores L/M/Q/H, versiones 1 a 40,
   máscara elegida por puntaje. Uso: QR.svg("texto", { nivel: "L", tam: 240 }) → <svg> listo para meter en la página.
   Escrito para Aló! siguiendo el algoritmo público de la norma (mismo enfoque que la librería MIT de Nayuki). */
"use strict";
const QR = (() => {
  const NIVELES = { L: 0, M: 1, Q: 2, H: 3 };
  const FORMATO = [1, 0, 3, 2]; // bits de formato de L, M, Q, H
  const ECC_POR_BLOQUE = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
  ];
  const BLOQUES = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
  ];

  const bit = (x, i) => ((x >>> i) & 1) !== 0;

  function modulosCrudos(v) {
    let r = (16 * v + 128) * v + 64;
    if (v >= 2) {
      const n = Math.floor(v / 7) + 2;
      r -= (25 * n - 10) * n - 55;
      if (v >= 7) r -= 36;
    }
    return r;
  }
  const palabrasDatos = (v, n) => Math.floor(modulosCrudos(v) / 8) - ECC_POR_BLOQUE[n][v] * BLOQUES[n][v];

  /* aritmética de Reed-Solomon en GF(2^8) con el polinomio 0x11D */
  function mult(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xff;
  }
  function divisor(grado) {
    const r = new Array(grado).fill(0);
    r[grado - 1] = 1;
    let raiz = 1;
    for (let i = 0; i < grado; i++) {
      for (let j = 0; j < grado; j++) {
        r[j] = mult(r[j], raiz);
        if (j + 1 < grado) r[j] ^= r[j + 1];
      }
      raiz = mult(raiz, 0x02);
    }
    return r;
  }
  function resto(datos, div) {
    const r = new Array(div.length).fill(0);
    for (const b of datos) {
      const f = b ^ r.shift();
      r.push(0);
      div.forEach((c, i) => { r[i] ^= mult(c, f); });
    }
    return r;
  }

  function codificar(texto, nivel) {
    const bytes = Array.from(new TextEncoder().encode(String(texto)));
    let v = 1;
    for (; v <= 40; v++) {
      const cap = palabrasDatos(v, nivel) * 8;
      const usados = 4 + (v < 10 ? 8 : 16) + bytes.length * 8;
      if (usados <= cap) break;
    }
    if (v > 40) throw new Error("El texto es demasiado largo para un código QR");
    /* los bits: modo bytes (0100), largo y los datos */
    const bits = [];
    const poner = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    poner(4, 4);
    poner(bytes.length, v < 10 ? 8 : 16);
    bytes.forEach(b => poner(b, 8));
    const cap = palabrasDatos(v, nivel) * 8;
    poner(0, Math.min(4, cap - bits.length));
    poner(0, (8 - bits.length % 8) % 8);
    for (let relleno = 0xec; bits.length < cap; relleno ^= 0xec ^ 0x11) poner(relleno, 8);
    const datos = [];
    for (let i = 0; i < bits.length; i += 8) datos.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
    return { v, palabras: intercalar(datos, v, nivel) };
  }

  /* divide en bloques, agrega la corrección de errores de cada uno e intercala */
  function intercalar(datos, v, nivel) {
    const nb = BLOQUES[nivel][v], ecc = ECC_POR_BLOQUE[nivel][v];
    const crudas = Math.floor(modulosCrudos(v) / 8);
    const cortos = nb - crudas % nb, largoCorto = Math.floor(crudas / nb);
    const div = divisor(ecc);
    const bloques = [];
    for (let i = 0, k = 0; i < nb; i++) {
      const d = datos.slice(k, k + largoCorto - ecc + (i < cortos ? 0 : 1));
      k += d.length;
      const e = resto(d, div);
      if (i < cortos) d.push(0);
      bloques.push(d.concat(e));
    }
    const out = [];
    for (let i = 0; i < bloques[0].length; i++) {
      bloques.forEach((b, j) => { if (i !== largoCorto - ecc || j >= cortos) out.push(b[i]); });
    }
    return out;
  }

  function matriz(texto, nivelTxt) {
    const nivel = NIVELES[nivelTxt] ?? NIVELES.M;
    const { v, palabras } = codificar(texto, nivel);
    const t = v * 4 + 17;
    const m = Array.from({ length: t }, () => new Array(t).fill(false));
    const fija = Array.from({ length: t }, () => new Array(t).fill(false));
    const fijar = (x, y, oscuro) => { m[y][x] = oscuro; fija[y][x] = true; };

    /* patrones fijos: tiempo, buscadores, alineación, formato (provisorio) y versión */
    for (let i = 0; i < t; i++) { fijar(6, i, i % 2 === 0); fijar(i, 6, i % 2 === 0); }
    [[3, 3], [t - 4, 3], [3, t - 4]].forEach(([cx, cy]) => {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= t || y >= t) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        fijar(x, y, d !== 2 && d !== 4);
      }
    });
    const pos = [];
    if (v > 1) {
      const n = Math.floor(v / 7) + 2;
      const paso = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2;
      pos.push(6);
      for (let p = t - 7; pos.length < n; p -= paso) pos.splice(1, 0, p);
    }
    pos.forEach((x, i) => pos.forEach((y, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) fijar(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    const formato = mascara => {
      const dato = (FORMATO[nivel] << 3) | mascara;
      let r = dato;
      for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((dato << 10) | r) ^ 0x5412;
      for (let i = 0; i <= 5; i++) fijar(8, i, bit(b, i));
      fijar(8, 7, bit(b, 6));
      fijar(8, 8, bit(b, 7));
      fijar(7, 8, bit(b, 8));
      for (let i = 9; i < 15; i++) fijar(14 - i, 8, bit(b, i));
      for (let i = 0; i < 8; i++) fijar(t - 1 - i, 8, bit(b, i));
      for (let i = 8; i < 15; i++) fijar(8, t - 15 + i, bit(b, i));
      fijar(8, t - 8, true);
    };
    formato(0);
    if (v >= 7) {
      let r = v;
      for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
      const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) {
        const a = t - 11 + i % 3, c = Math.floor(i / 3);
        fijar(a, c, bit(b, i));
        fijar(c, a, bit(b, i));
      }
    }

    /* los datos, en zigzag de abajo hacia arriba, de a dos columnas */
    let i = 0;
    for (let der = t - 1; der >= 1; der -= 2) {
      if (der === 6) der = 5;
      for (let vert = 0; vert < t; vert++) for (let j = 0; j < 2; j++) {
        const x = der - j, arriba = ((der + 1) & 2) === 0, y = arriba ? t - 1 - vert : vert;
        if (!fija[y][x] && i < palabras.length * 8) { m[y][x] = bit(palabras[i >>> 3], 7 - (i & 7)); i++; }
      }
    }

    /* la máscara con menos puntaje de castigo */
    const CONDS = [
      (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
      (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
      (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0
    ];
    const enmascarar = k => { for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) if (!fija[y][x] && CONDS[k](x, y)) m[y][x] = !m[y][x]; };
    let mejor = 0, puntaje = Infinity;
    for (let k = 0; k < 8; k++) {
      enmascarar(k);
      formato(k);
      const p = castigo(m, t);
      if (p < puntaje) { puntaje = p; mejor = k; }
      enmascarar(k); // se deshace (XOR)
    }
    enmascarar(mejor);
    formato(mejor);
    return m;
  }

  function castigo(m, t) {
    let p = 0, oscuros = 0;
    const linea = get => {
      let corrida = 1;
      for (let i = 1; i < t; i++) {
        if (get(i) === get(i - 1)) { corrida++; if (corrida === 5) p += 3; else if (corrida > 5) p++; }
        else corrida = 1;
      }
      /* parecidos a un buscador: 1011101 con 4 claros a un lado */
      for (let i = 0; i + 10 < t; i++) {
        const s = [];
        for (let k = 0; k < 11; k++) s.push(get(i + k) ? 1 : 0);
        const txt = s.join("");
        if (txt === "10111010000" || txt === "00001011101") p += 40;
      }
    };
    for (let y = 0; y < t; y++) linea(x => m[y][x]);
    for (let x = 0; x < t; x++) linea(y => m[y][x]);
    for (let y = 0; y < t - 1; y++) for (let x = 0; x < t - 1; x++) {
      const c = m[y][x];
      if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3;
    }
    for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) if (m[y][x]) oscuros++;
    const total = t * t;
    p += Math.floor(Math.abs(oscuros * 20 - total * 10) / total) * 10;
    return p;
  }

  /* el dibujo: un solo <path> (liviano aunque el código sea grande), con el margen blanco que pide la norma */
  function svg(texto, opc = {}) {
    const m = matriz(texto, opc.nivel || "M");
    const t = m.length, borde = 4, total = t + borde * 2;
    let d = "";
    for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) if (m[y][x]) d += `M${x + borde} ${y + borde}h1v1h-1z`;
    const lado = opc.tam || 240;
    return `<svg class="qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${lado}" height="${lado}" shape-rendering="crispEdges" role="img" aria-label="${esc(opc.etiqueta || "Código QR")}"><rect width="${total}" height="${total}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }

  return { svg, matriz };
})();

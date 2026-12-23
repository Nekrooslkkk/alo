/* ALÓ! · js/tono.js — cambiar el tono sin cambiar la velocidad (0.9.10). Corre en el hilo del sonido (AudioWorklet).
   Antes eran dos ecos cruzados: sonaba a lata y temblaba. Ahora es WSOLA: la canción se estira cortándola en pedazos de 70 ms que se pegan justo donde las
   ondas calzan, y después se lee más rápido o más lento. Si el tono está en 0, pasa derecho. Nunca suelta un número roto: uno solo dejaba mudo el ecualizador. */
class AloTono extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: "r", defaultValue: 1, minValue: .4, maxValue: 2.5, automationRate: "k-rate" }]; }
  constructor() {
    super(); const s = sampleRate; this.SEQ = Math.round(s * .07); this.OV = Math.round(s * .012) & ~3; this.SK = Math.round(s * .018) & ~3; this.N = 1 << 16; this.K = this.N - 1;
    this.e = [new Float32Array(this.N), new Float32Array(this.N)]; this.mo = new Float32Array(this.N); /* lo que entra (izq, der) y su suma */
    this.s = [new Float32Array(this.N), new Float32Array(this.N)]; /* lo estirado */
    this.cola = [new Float32Array(this.OV), new Float32Array(this.OV)]; this.colaM = new Float32Array(this.OV); this.r = 1; this.mezcla = 0; this.limpiar();
  }
  limpiar() { this.w = 0; this.p = 0; this.sw = 0; this.sr = 0; this.parte = true; for (const b of [...this.e, ...this.s, ...this.cola]) b.fill(0); this.mo.fill(0); this.colaM.fill(0); }
  /* un pedazo más de lo estirado, pegado donde mejor calza con el anterior */
  pedazo(r) {
    const { SEQ, OV, SK, K, mo, colaM } = this, p0 = Math.floor(this.p); if (this.w < p0 + SK + SEQ + 4) return false; let d = 0;
    if (!this.parte) {
      let mejor = -1e9; const medir = (q, paso) => { let c = 0, n = 1e-6; for (let i = 0; i < OV; i += paso) { const x = mo[(p0 + q + i) & K]; c += x * colaM[i]; n += x * x; } return c / Math.sqrt(n); };
      for (let q = 0; q < SK; q += 4) { const c = medir(q, 4); if (c > mejor) { mejor = c; d = q; } }
      const g = d; mejor = -1e9; for (let q = Math.max(0, g - 3); q <= g + 3; q++) { const c = medir(q, 2); if (c > mejor) { mejor = c; d = q; } }
    }
    const a = p0 + d, L = SEQ - OV; for (let c = 0; c < 2; c++) { const e = this.e[c], s = this.s[c], t = this.cola[c]; for (let i = 0; i < L; i++) { const x = e[(a + i) & K]; s[(this.sw + i) & K] = i < OV && !this.parte ? t[i] + (x - t[i]) * (i / OV) : x; } for (let i = 0; i < OV; i++) t[i] = e[(a + L + i) & K]; }
    for (let i = 0; i < OV; i++) colaM[i] = mo[(a + L + i) & K]; this.sw += L; this.parte = false; this.p += L / r; return true;
  }
  process(ent, sal, par) {
    const i = ent[0], o = sal[0], L = o[0].length, K = this.K, quiere = par.r[0] > 0 ? par.r[0] : 1; const a = i[0], b = i[1] || i[0], w0 = this.w;
    for (let n = 0; n < L; n++) { let x = a ? a[n] : 0, y = b ? b[n] : 0; if (!(x > -8 && x < 8)) x = 0; if (!(y > -8 && y < 8)) y = 0; const k = (w0 + n) & K; this.e[0][k] = x; this.e[1][k] = y; this.mo[k] = (x + y) * .5; } this.w += L;
    this.r += (quiere - this.r) * .25; if (Math.abs(this.r - quiere) < 1e-4) this.r = quiere; const usa = Math.abs(quiere - 1) > 1e-4;
    if (!usa && this.mezcla <= 0) { for (let c = 0; c < o.length; c++) { const e = this.e[c & 1]; for (let n = 0; n < L; n++) o[c][n] = e[(w0 + n) & K]; } this.activo = false; return true; }
    if (!this.activo) { this.activo = true; this.p = Math.max(0, this.w - this.SEQ - this.SK - 8); this.sw = this.sr = 0; this.parte = true; this.r = quiere; }
    const r = this.r; let v = 4; while (this.sw - this.sr < L * r + 4 && v-- > 0 && this.pedazo(r)); if (this.w - this.p > this.N * .7) this.p = this.w - this.SEQ - this.SK - 8;
    const hay = this.sw - this.sr >= L * r + 3;
    for (let n = 0; n < L; n++) {
      if (usa) { if (hay && this.mezcla < 1) this.mezcla = Math.min(1, this.mezcla + 1 / 900); } else this.mezcla = Math.max(0, this.mezcla - 1 / 900);
      const q = Math.floor(this.sr), z = this.sr - q; for (let c = 0; c < o.length; c++) { const s = this.s[c & 1], y0 = s[(q - 1) & K], y1 = s[q & K], y2 = s[(q + 1) & K], y3 = s[(q + 2) & K], m = hay ? y1 + .5 * z * (y2 - y0 + z * (2 * y0 - 5 * y1 + 4 * y2 - y3 + z * (3 * (y1 - y2) + y3 - y0))) : 0, seco = this.e[c & 1][(w0 + n) & K], f = m * this.mezcla + seco * (1 - this.mezcla); o[c][n] = f > -8 && f < 8 ? f : 0; }
      if (hay) this.sr += r;
    }
    return true;
  }
}
registerProcessor("alo-tono", AloTono);

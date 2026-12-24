"use strict";
/* ALÓ! · js/mapa/micro3d.js — la micro en 3D, roja y blanca (0.9.12, pedido de Vicente). Hecha aquí, cara por cara, con WebGL y sin librerías: carrocería, vidrios,
   puertas, ruedas que giran a tu velocidad, focos y el letrero con el número. Es un dibujo propio: no lleva la marca de nadie. Se gira con el dedo.
   Micro3D.crear(canvas, {n, hacia}) → {velocidad(kmh), rumbo(grados), soltar()} */
(function (raiz) {
  const VS = "attribute vec3 p;attribute vec3 n;attribute vec3 c;attribute vec2 u;attribute float k;uniform mat4 m;uniform mat3 r;uniform float g;varying vec3 vc;varying vec3 vn;varying vec3 vp;varying vec2 vu;varying float vk;void main(){vec3 q=p;vec3 s=n;if(k>1.5&&k<2.5){vec3 o;float a=cos(g),b=sin(g);o=vec3(p.x>0.?1.95:-2.75,.52,0.);vec2 d=q.xy-o.xy;q.xy=o.xy+vec2(d.x*a-d.y*b,d.x*b+d.y*a);s.xy=vec2(n.x*a-n.y*b,n.x*b+n.y*a);}gl_Position=m*vec4(q,1.);vc=c;vn=r*s;vp=q;vu=u;vk=k;}";
  const FS = "precision mediump float;varying vec3 vc;varying vec3 vn;varying vec3 vp;varying vec2 vu;varying float vk;uniform sampler2D t;uniform float f;void main(){vec3 n=normalize(vn);float d=max(0.,dot(n,normalize(vec3(.35,.85,.5))));float a=.58+.56*d;vec3 c=vc*a;if(vk>.5&&vk<1.5){float w=smoothstep(.2,.9,n.y*.5+.5);c=mix(vec3(.05,.08,.12),vec3(.42,.56,.70),pow(1.-abs(n.z*.6+n.x*.2),2.)*.55+w*.12)+vec3(.35)*smoothstep(.02,0.,abs(fract((vp.x+vp.y*.7)*.42)-.5)-.10)*.35;}if(vk>2.5&&vk<3.5){c=texture2D(t,vu).rgb*1.25;}if(vk>3.5){c=vc*(.55+.75*f);}float h=pow(max(0.,dot(reflect(-normalize(vec3(.35,.85,.5)),n),vec3(0.,0.,1.))),24.);c+=vec3(.5)*h*(vk<1.5?1.:.2);gl_FragColor=vec4(c,1.);}";
  /* el modelo: x hacia adelante, y arriba, z a la derecha. k: 0 pintura, 1 vidrio, 2 rueda, 3 letrero, 4 luz */
  function modelo() {
    const v = [], ROJO = [.93, .08, .12], BLANCO = [.95, .96, .97], NEGRO = [.07, .08, .09], GRIS = [.55, .58, .62];
    const cara = (a, b, c, d, col, k = 0, uv = null) => { const n = (() => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...x) || 1; return x.map(y => y / l); })(), U = uv || [[0, 0], [0, 0], [0, 0], [0, 0]], p = [a, b, c, d]; [0, 1, 2, 0, 2, 3].forEach(i => v.push(...p[i], ...n, ...col, ...U[i], k)); };
    const caja = (x0, y0, z0, x1, y1, z1, col, k = 0) => { cara([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, k); cara([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, k); cara([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, k); cara([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, k); cara([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, k); cara([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, k); };
    const L = 4.4, W = 1.05, w = W - .05;
    /* abajo roja, arriba blanca, con la franja que sube hacia atrás */
    caja(-L, .34, -W, L, 1.12, W, ROJO); caja(-L, 1.12, -W, L, 1.28, W, BLANCO); caja(-L, 2.16, -W, L, 2.62, W, BLANCO); caja(-L + .06, 1.28, -w, L - .06, 2.16, w, NEGRO);
    [1, -1].forEach(s => { const z = s * (W + .006), t = (a, b, c, col) => (s > 0 ? cara(a, b, c, c, col) : cara(c, b, a, a, col)); t([-L, 1.28, z], [-L + 2.5, 1.28, z], [-L, 2.62, z], ROJO); t([-L, 2.62, z], [-L + 2.5, 1.28, z], [-L + 2.9, 1.28, z], ROJO); });
    /* techo un poco más angosto, y el aire acondicionado */
    caja(-L + .1, 2.62, -W + .1, L - .14, 2.72, W - .1, BLANCO); caja(-2.6, 2.72, -.6, -.7, 2.92, .6, BLANCO); caja(.7, 2.72, -.5, 1.8, 2.84, .5, GRIS);
    /* ventanas */
    for (let i = 0; i < 6; i++) { const x = -L + 1.55 + i * 1.02; if (x + .92 > 3.25) break; caja(x, 1.34, -W - .004, x + .92, 2.1, -W + .02, NEGRO, 1); if (!(i === 2 || i === 0)) caja(x, 1.34, W - .02, x + .92, 2.1, W + .004, NEGRO, 1); }
    /* puertas (a la derecha, por donde se sube) */
    [[3.18, 4.18], [-.53, .5], [-2.02, -1.05]].forEach(([a, b]) => { caja(a, .42, W - .02, b, 2.12, W + .012, GRIS); const m = (a + b) / 2; caja(a + .05, .52, W, m - .03, 2.04, W + .022, NEGRO, 1); caja(m + .03, .52, W, b - .05, 2.04, W + .022, NEGRO, 1); });
    caja(3.2, 1.3, -W - .006, 4.2, 2.1, -W + .02, NEGRO, 1);
    /* frente: parabrisas, letrero, focos; atrás: vidrio y luces */
    const x = L + .012; cara([x, 1.02, W - .1], [x, 1.02, -W + .1], [x, 2.14, -W + .1], [x, 2.14, W - .1], NEGRO, 1); cara([x + .004, 2.2, W - .12], [x + .004, 2.2, -W + .12], [x + .004, 2.56, -W + .12], [x + .004, 2.56, W - .12], NEGRO, 3, [[0, 1], [1, 1], [1, 0], [0, 0]]);
    [.62, -.94].forEach(z => cara([x, .56, z + .32], [x, .56, z], [x, .78, z], [x, .78, z + .32], [1, .97, .82], 4)); caja(L, .3, -W + .06, L + .07, .5, W - .06, NEGRO);
    const y = -L - .012; cara([y, 1.36, -W + .16], [y, 1.36, W - .16], [y, 2.08, W - .16], [y, 2.08, -W + .16], NEGRO, 1); [.66, -.94].forEach(z => cara([y, .62, z], [y, .62, z + .28], [y, 1.0, z + .28], [y, 1.0, z], [1, .12, .1], 4));
    cara([-.4, 2.2, -W - .012], [-1.9, 2.2, -W - .012], [-1.9, 2.54, -W - .012], [-.4, 2.54, -W - .012], NEGRO, 3, [[0, 1], [1, 1], [1, 0], [0, 0]]); cara([1.0, 2.2, W + .012], [2.6, 2.2, W + .012], [2.6, 2.54, W + .012], [1.0, 2.54, W + .012], NEGRO, 3, [[0, 1], [1, 1], [1, 0], [0, 0]]);
    /* espejos */
    [1, -1].forEach(s => caja(L - .05, 1.7, s * (W + .08) - .05, L + .22, 2.1, s * (W + .08) + .05, NEGRO));
    /* ruedas: 2 ejes, con llanta de rayos para que se note que giran */
    const N = 20, R = .47; [1.95, -2.75].forEach(cx => [1, -1].forEach(s => { const z1 = s * (W + .03), z0 = s * (W - .3); for (let i = 0; i < N; i++) { const a = i / N * 6.28319, b = (i + 1) / N * 6.28319, P = (g, r, z) => [cx + Math.cos(g) * r, .52 + Math.sin(g) * r, z], q = (A, B, C, D, col) => (s > 0 ? cara(A, B, C, D, col, 2) : cara(D, C, B, A, col, 2)); q(P(a, R, z0), P(b, R, z0), P(b, R, z1), P(a, R, z1), NEGRO); q(P(a, .28, z1), P(a, R, z1), P(b, R, z1), P(b, .28, z1), NEGRO); q(P(a, .02, z1 + s * .01), P(a, .28, z1 + s * .01), P(b, .28, z1 + s * .01), P(b, .02, z1 + s * .01), i % 4 < 2 ? [.82, .84, .87] : [.45, .47, .5]); } }));
    return new Float32Array(v);
  }
  let datos = null;
  function letrero(n, hacia) { const c = document.createElement("canvas"); c.width = 512; c.height = 96; const x = c.getContext("2d"); x.fillStyle = "#0b0a06"; x.fillRect(0, 0, 512, 96); x.fillStyle = "#ffb21a"; x.textBaseline = "middle"; x.font = '700 74px "Segoe UI",Tahoma,sans-serif'; x.fillText(n, 14, 52); const w = x.measureText(n).width + 34; let t = String(hacia || "").toUpperCase(), z = 40; do { x.font = `700 ${z}px "Segoe UI",Tahoma,sans-serif`; } while (x.measureText(t).width > 498 - w && --z > 22); while (t.length > 3 && x.measureText(t).width > 498 - w) t = t.slice(0, -1); x.fillText(t, w, 52); return c; }
  function crear(lienzo, { n = "", hacia = "" } = {}) {
    const g = lienzo.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: false, powerPreference: "low-power" }); if (!g) return null;
    const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; }, P = g.createProgram();
    g.attachShader(P, sh(g.VERTEX_SHADER, VS)); g.attachShader(P, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(P); g.useProgram(P); datos = datos || modelo(); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, datos, g.STATIC_DRAW);
    let o = 0; [["p", 3], ["n", 3], ["c", 3], ["u", 2], ["k", 1]].forEach(([a, t]) => { const l = g.getAttribLocation(P, a); if (l >= 0) { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, t, g.FLOAT, false, 48, o); } o += t * 4; });
    g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, letrero(n, hacia)); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    const U = k => g.getUniformLocation(P, k), um = U("m"), ur = U("r"), ug = U("g"), uf = U("f"); g.enable(g.DEPTH_TEST); 
    let vivo = true, vel = 0, va = 0, giro = 0, az = -.72, el = .26, mano = 0, antes = performance.now(), cuadro = 0;
    function pintar(t) {
      if (!vivo) return; cuadro = requestAnimationFrame(pintar); if (t - antes < 30 || !lienzo.isConnected) { if (!lienzo.isConnected) soltar(); return; } const dt = Math.min(.1, (t - antes) / 1000); antes = t;
      const e = Math.min(2, vistaDe(lienzo).devicePixelRatio || 1), W = Math.round(lienzo.clientWidth * e), H = Math.round(lienzo.clientHeight * e); if (!W || !H) return; if (lienzo.width !== W || lienzo.height !== H) { lienzo.width = W; lienzo.height = H; }
      va += (vel - va) * Math.min(1, dt * 2); giro -= va / 3.6 / .47 * dt; if (!mano) az += dt * .16;
      const as = W / H, d = 9.6 * Math.max(1, 1.7 / as), f = 1 / Math.tan(.36), ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el), tiem = Math.sin(t / 90) * .006 * Math.min(1, va / 20);
      /* mirar al centro de la micro */
      const R = [ca, sa * se, -sa * ce, 0, ce, se, sa, -ca * se, ca * ce], ty = -1.35 + tiem, N = .5, F = 60, a = f / as, b = f, c = (F + N) / (N - F), q = 2 * F * N / (N - F), M = new Float32Array(16);
      for (let i = 0; i < 3; i++) { const X = R[i * 3], Y = R[i * 3 + 1], Z = R[i * 3 + 2]; M[i * 4] = a * X; M[i * 4 + 1] = b * Y; M[i * 4 + 2] = c * Z; M[i * 4 + 3] = -Z; } const Y = R[4] * ty, Z = R[5] * ty - d; M[13] = b * Y; M[14] = c * Z + q; M[15] = -Z;
      g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.uniformMatrix4fv(um, false, M); g.uniformMatrix3fv(ur, false, new Float32Array(R)); g.uniform1f(ug, giro); g.uniform1f(uf, 1); g.drawArrays(g.TRIANGLES, 0, datos.length / 12);
    }
    let x0 = 0, y0 = 0; lienzo.style.touchAction = "none"; lienzo.addEventListener("pointerdown", e => { mano = 1; x0 = e.clientX; y0 = e.clientY; lienzo.setPointerCapture(e.pointerId); }); lienzo.addEventListener("pointermove", e => { if (!mano) return; az += (e.clientX - x0) * .012; el = Math.max(-.05, Math.min(1.1, el + (e.clientY - y0) * .008)); x0 = e.clientX; y0 = e.clientY; }); ["pointerup", "pointercancel"].forEach(q => lienzo.addEventListener(q, () => { mano = 0; }));
    function soltar() { if (!vivo) return; vivo = false; cancelAnimationFrame(cuadro); const x = g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }
    cuadro = requestAnimationFrame(pintar);
    return { velocidad(k) { vel = Math.max(0, Math.min(110, k || 0)); }, soltar, get va() { return va; } };
  }
  raiz.Micro3D = { crear, _modelo: modelo };
})(window);

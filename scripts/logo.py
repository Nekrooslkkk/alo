#!/usr/bin/env python3
# ALÓ! · scripts/logo.py — arma el logo de Aló! (0.7) en SVG, a mano, sin programas de dibujo:
#   img/logo.svg        el ícono grande: disco de teléfono de rueda (cromo con bisel), cara de esfera esmeralda,
#                       el OJO es un celular touch antiguo y la SONRISA un auricular rojo rubí con su cordón enrulado
#   img/logo-chico.svg  el mismo, simplificado para 16–32 px (sin números ni cordón: se leería como mancha)
#   img/alo-letras.svg  la palabra «ALÓ!» gorda, en 3D y de colores, como los logos de empresas de los 2000
# Las letras salen de la fuente Baloo 2 ExtraBold (licencia libre SIL OFL, fonts/baloo2-extrabold.woff2): se
# convierten en trazos, así el logo se ve igual en cualquier equipo aunque no tenga la fuente.
# Uso: python3 scripts/logo.py   (necesita: pip install fonttools brotli)
import math
import os

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def f(x):
    return ("%.1f" % x).rstrip("0").rstrip(".")


DEFS = """<defs>
  <linearGradient id="cromo" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".22" stop-color="#e9eef2"/><stop offset=".45" stop-color="#9aa7b1"/>
    <stop offset=".5" stop-color="#5f6c76"/><stop offset=".62" stop-color="#c9d3da"/><stop offset=".85" stop-color="#f4f7f9"/><stop offset="1" stop-color="#7d8a94"/>
  </linearGradient>
  <linearGradient id="cromoHundido" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#4b5660"/><stop offset=".5" stop-color="#aab6bf"/><stop offset="1" stop-color="#ffffff"/>
  </linearGradient>
  <radialGradient id="rueda" cx="50%" cy="50%" r="50%">
    <stop offset=".62" stop-color="#dfe6eb"/><stop offset=".8" stop-color="#b9c5ce"/><stop offset=".93" stop-color="#eef3f6"/><stop offset="1" stop-color="#8996a0"/>
  </radialGradient>
  <radialGradient id="hoyo" cx="50%" cy="30%" r="70%">
    <stop offset="0" stop-color="#0c1814"/><stop offset=".7" stop-color="#26443a"/><stop offset="1" stop-color="#6f9a89"/>
  </radialGradient>
  <radialGradient id="esmalte" cx="42%" cy="32%" r="75%">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".65" stop-color="#eef6f1"/><stop offset="1" stop-color="#b8cdc1"/>
  </radialGradient>
  <radialGradient id="cara" cx="38%" cy="26%" r="82%">
    <stop offset="0" stop-color="#f4ffd8"/><stop offset=".16" stop-color="#b6f56c"/><stop offset=".42" stop-color="#3fc23a"/>
    <stop offset=".72" stop-color="#11822a"/><stop offset=".92" stop-color="#075219"/><stop offset="1" stop-color="#03300d"/>
  </radialGradient>
  <radialGradient id="reboteCara" cx="50%" cy="100%" r="60%">
    <stop offset="0" stop-color="#b8fff0" stop-opacity=".75"/><stop offset=".55" stop-color="#4fe0b0" stop-opacity=".25"/><stop offset="1" stop-color="#4fe0b0" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="brilloCara" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".55" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="bisel" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#cfd8de"/><stop offset="1" stop-color="#46525b"/>
  </linearGradient>
  <linearGradient id="pantalla" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#33495a"/><stop offset=".4" stop-color="#0a141b"/><stop offset="1" stop-color="#000"/>
  </linearGradient>
  <radialGradient id="iris" cx="36%" cy="30%" r="72%">
    <stop offset="0" stop-color="#f3ffe2"/><stop offset=".26" stop-color="#8dff6a"/><stop offset=".66" stop-color="#12a845"/><stop offset="1" stop-color="#02391a"/>
  </radialGradient>
  <linearGradient id="rubi" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ff9aa4"/><stop offset=".22" stop-color="#ff3348"/><stop offset=".58" stop-color="#c80d26"/><stop offset=".86" stop-color="#7d0014"/><stop offset="1" stop-color="#4a000b"/>
  </linearGradient>
  <linearGradient id="rubiTapa" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ff8f9b"/><stop offset=".35" stop-color="#ef1d35"/><stop offset="1" stop-color="#5e000e"/>
  </linearGradient>
  <filter id="sombra" x="-25%" y="-25%" width="150%" height="150%"><feDropShadow dx="0" dy="4" stdDeviation="3.6" flood-color="#021a08" flood-opacity=".6"/></filter>
  <filter id="sombraSuave" x="-25%" y="-25%" width="150%" height="150%"><feDropShadow dx="0" dy="2" stdDeviation="1.8" flood-color="#000" flood-opacity=".55"/></filter>
  <filter id="difuso" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="brillar" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.2"/></filter>
  <clipPath id="enCara"><circle cx="128" cy="128" r="78"/></clipPath>
</defs>"""


def hoyos(chico):
    """los 10 hoyos del disco, como en un teléfono de verdad: el 1 a la derecha y van subiendo en contra del reloj
    (2 y 3 arriba, 5 y 6 a la izquierda) hasta el 0 abajo; entre el 0 y el 1 queda el tope de metal"""
    out = []
    for k in range(10):
        num = (k + 1) % 10
        ang = math.radians(10 + k * 30.2)
        x, y = 128 + 100 * math.cos(ang), 128 - 100 * math.sin(ang)
        out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="14.2" fill="url(#cromoHundido)"/>')
        out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="12.6" fill="url(#hoyo)" stroke="#0b221a" stroke-width="1.2"/>')
        if not chico:
            out.append(f'<circle cx="{f(x)}" cy="{f(y + .8)}" r="9.4" fill="url(#esmalte)" stroke="#6a8577" stroke-width=".8"/>')
            out.append(f'<text x="{f(x)}" y="{f(y + 4.8)}" text-anchor="middle" font-family="Tahoma,Verdana,Arial,sans-serif" font-size="11.5" font-weight="700" fill="#14251e">{num}</text>')
            out.append(f'<path d="M{f(x - 7.4)} {f(y - 4.6)} A8.6 8.6 0 0 1 {f(x + 7.4)} {f(y - 4.6)}" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>')
    return "\n  ".join(out)


def cordon():
    """el cordón enrulado del auricular: sale de la tapa derecha y baja hacia el tope del disco"""
    pts, n = [], 26
    for i in range(n + 1):
        t = i / n
        # la curva por donde va el cordón (de la tapa derecha hacia abajo a la derecha)
        cx = 186 + 22 * t + 8 * math.sin(t * math.pi)
        cy = 156 + 50 * t
        # los rulos: un círculo chico que gira a lo largo de la curva
        a = t * 8 * 2 * math.pi
        pts.append((cx + 4.6 * math.cos(a), cy + 3.2 * math.sin(a)))
    d = "M" + " L".join(f"{f(x)} {f(y)}" for x, y in pts)
    return (f'<path d="{d}" fill="none" stroke="#3a0008" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="url(#rubi)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="#ffc2c8" stroke-width=".9" stroke-linecap="round" opacity=".7" transform="translate(-.6 -.8)"/>')


def logo(chico=False):
    partes = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">',
              '<title>Aló!</title>', DEFS,
              '<!-- sombra en el piso -->',
              '<ellipse cx="128" cy="247" rx="86" ry="7" fill="#02160a" opacity=".45" filter="url(#difuso)"/>',
              '<!-- el disco de teléfono: aro de cromo con bisel, la rueda y sus diez hoyos -->',
              '<circle cx="128" cy="128" r="124" fill="#0d1a15"/>',
              '<circle cx="128" cy="128" r="121.5" fill="url(#cromo)"/>',
              '<circle cx="128" cy="128" r="115" fill="url(#rueda)" stroke="#5a6872" stroke-width="1.4"/>',
              '<path d="M22 112 A107 107 0 0 1 234 112" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>',
              hoyos(chico),
              '<!-- el tope de metal (donde se detenía el dedo) -->',
              '<path d="M188 196 Q204 208 216 224" fill="none" stroke="#18232a" stroke-width="15" stroke-linecap="round"/>',
              '<path d="M188 196 Q204 208 216 224" fill="none" stroke="url(#bisel)" stroke-width="10" stroke-linecap="round"/>',
              '<path d="M191 195 Q204 205 213 218" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>',
              '<!-- la cara: esfera esmeralda de vidrio (Aero) -->',
              '<g transform="translate(128 128) scale(1.17) translate(-128 -128)">' if chico else '<g>',
              '<circle cx="128" cy="131" r="80" fill="#021c08" opacity=".55" filter="url(#difuso)"/>',
              '<circle cx="128" cy="128" r="80.5" fill="#042a0c"/>',
              '<circle cx="128" cy="128" r="78" fill="url(#cara)"/>',
              '<g clip-path="url(#enCara)"><ellipse cx="128" cy="196" rx="70" ry="34" fill="url(#reboteCara)"/>',
              '<path d="M52 118 C60 72 96 52 128 52 C160 52 196 72 204 118 C176 98 80 98 52 118Z" fill="url(#brilloCara)" opacity=".85"/></g>',
              '<circle cx="128" cy="128" r="76.5" fill="none" stroke="#eaffd6" stroke-width="1.6" opacity=".55"/>',
              '<!-- el OJO: un celular touch antiguo, cromado, con el ojo brillando en la pantalla -->',
              '<g filter="url(#sombra)" transform="rotate(-7 128 96)">',
              '<rect x="96" y="50" width="64" height="88" rx="11" fill="#141c22"/>',
              '<rect x="98" y="52" width="60" height="84" rx="9.5" fill="url(#bisel)"/>',
              '<rect x="100.6" y="54.6" width="54.8" height="78.8" rx="7.6" fill="none" stroke="#fff" stroke-width="1.2" opacity=".85"/>',
              '<rect x="120" y="57.6" width="16" height="2.8" rx="1.4" fill="#34434d"/>',
              '<rect x="104" y="63" width="48" height="56" rx="2.6" fill="url(#pantalla)" stroke="#0a1116" stroke-width="1.3"/>',
              '<circle cx="128" cy="91" r="19" fill="#5cff7c" opacity=".35" filter="url(#brillar)"/>',
              '<circle cx="128" cy="91" r="15.5" fill="url(#iris)" stroke="#043516" stroke-width="1.3"/>',
              '<circle cx="128.6" cy="91.8" r="6.6" fill="#011506"/>',
              '<circle cx="122.8" cy="85.6" r="3.9" fill="#fff"/>',
              '<circle cx="133.8" cy="97" r="1.7" fill="#fff" opacity=".85"/>',
              '<path d="M105 64 H136 L115 118 H105Z" fill="#fff" opacity=".13"/>',
              '<rect x="120" y="122.5" width="16" height="7.4" rx="3.4" fill="url(#esmalte)" stroke="#4e5d67" stroke-width="1.2"/>',
              '<rect x="122.2" y="123.8" width="11.6" height="2.4" rx="1.2" fill="#fff" opacity=".9"/>',
              '</g>']
    if not chico:
        partes += ['<!-- el cordón enrulado del auricular -->', cordon()]
    partes += ['<!-- la SONRISA: el auricular rojo rubí de un teléfono de antes -->',
               '<g filter="url(#sombra)">',
               '<path d="M72 152 C88 194 168 194 184 152 C189 141 174 134 165 142 C155 152 147 164 128 164 C109 164 101 152 91 142 C82 134 67 141 72 152Z" fill="#3a0008"/>',
               '<path d="M74.5 151.6 C90 190.5 166 190.5 181.5 151.6 C185.5 142.6 173.5 137 166.3 143.6 C156 153.4 147.5 166.5 128 166.5 C108.5 166.5 100 153.4 89.7 143.6 C82.5 137 70.5 142.6 74.5 151.6Z" fill="url(#rubi)"/>',
               '<ellipse cx="80" cy="147" rx="16" ry="11.5" transform="rotate(-36 80 147)" fill="#3a0008"/>',
               '<ellipse cx="80" cy="147" rx="14.2" ry="9.8" transform="rotate(-36 80 147)" fill="url(#rubiTapa)"/>',
               '<ellipse cx="176" cy="147" rx="16" ry="11.5" transform="rotate(36 176 147)" fill="#3a0008"/>',
               '<ellipse cx="176" cy="147" rx="14.2" ry="9.8" transform="rotate(36 176 147)" fill="url(#rubiTapa)"/>',
               '<g fill="#5a0010" opacity=".8"><circle cx="77" cy="146" r="1.5"/><circle cx="81.5" cy="143.5" r="1.5"/><circle cx="82.5" cy="148.5" r="1.5"/>',
               '<circle cx="179" cy="146" r="1.5"/><circle cx="174.5" cy="143.5" r="1.5"/><circle cx="173.5" cy="148.5" r="1.5"/></g>',
               '<path d="M90 158 Q128 184 166 158" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" opacity=".88"/>',
               '<path d="M98 164 Q128 181 158 164" fill="none" stroke="#ffd6da" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>',
               '<ellipse cx="75.5" cy="141.5" rx="6.6" ry="2.8" transform="rotate(-36 75.5 141.5)" fill="#fff" opacity=".9"/>',
               '<ellipse cx="172.5" cy="141.5" rx="6.6" ry="2.8" transform="rotate(36 172.5 141.5)" fill="#fff" opacity=".9"/>',
               '</g>', '</g>']
    if not chico:
        partes += ['<!-- el destello (como en los logos de vidrio) -->',
                   '<g transform="translate(48 40)"><circle r="9" fill="#fff" opacity=".55" filter="url(#brillar)"/>',
                   '<path d="M0 -15 L2.2 -2.2 L15 0 L2.2 2.2 L0 15 L-2.2 2.2 L-15 0 L-2.2 -2.2Z" fill="#fff"/></g>']
    partes.append('</svg>')
    return "\n".join(partes) + "\n"


def letras():
    """«ALÓ!» en 3D: extrusión oscura, borde negro, relleno de color por letra, brillo arriba y reflejo abajo"""
    from fontTools.ttLib import TTFont
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.boundsPen import BoundsPen
    fuente = TTFont(os.path.join(RAIZ, "fonts", "baloo2-extrabold.woff2"))
    gs, cmap, hmtx = fuente.getGlyphSet(), fuente.getBestCmap(), fuente["hmtx"]
    colores = [("A", "#ff9aa6", "#f0213b", "#8f0016", "#4a0009"),   # rubí
               ("L", "#c9ff9a", "#3fcf43", "#0d7a25", "#043a10"),   # esmeralda
               ("Ó", "#bfe6ff", "#3aa6ff", "#0c58b8", "#041f4d"),   # azul Aero
               ("!", "#fff2b0", "#ffc928", "#c77800", "#5c3300")]   # oro
    escala, x, base, ancho_total = 0.2, 0.0, 190.0, 0.0
    trazos = []
    for ch, *_ in colores:
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[g].draw(TransformPen(pen, (escala, 0, 0, -escala, x, base)))
        bp = BoundsPen(gs)
        gs[g].draw(bp)
        trazos.append((pen.getCommands(), x))
        x += hmtx[g][0] * escala - 6  # letras un poco apretadas, como un logo
    ancho_total = x + 6
    W, H = int(ancho_total + 40), 230
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 0 {W} {H}" width="{W}" height="{H}">', '<title>Aló!</title>', '<defs>']
    for i, (ch, c0, c1, c2, c3) in enumerate(colores):
        out.append(f'<linearGradient id="l{i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{c0}"/><stop offset=".35" stop-color="{c1}"/><stop offset=".78" stop-color="{c2}"/><stop offset="1" stop-color="{c3}"/></linearGradient>')
        out.append(f'<clipPath id="c{i}"><path d="{trazos[i][0]}"/></clipPath>')
    out.append('<linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".55" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>')
    out.append('<filter id="som" x="-10%" y="-10%" width="125%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#000" flood-opacity=".55"/></filter>')
    out.append('</defs>')
    out.append('<g filter="url(#som)">')
    for i, (d, _) in enumerate(trazos):
        c3 = colores[i][4]
        # la profundidad: copias corridas hacia abajo a la derecha, cada vez más oscuras
        for k in range(9, 0, -1):
            out.append(f'<path d="{d}" transform="translate({f(k * .7)} {f(k * 1.1)})" fill="{c3}" stroke="#000" stroke-width="{f(9 if k == 9 else 0)}" stroke-linejoin="round"/>')
        out.append(f'<path d="{d}" fill="none" stroke="#08080a" stroke-width="10" stroke-linejoin="round"/>')
        out.append(f'<path d="{d}" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linejoin="round" opacity=".9"/>')
        out.append(f'<path d="{d}" fill="url(#l{i})"/>')
        # brillo de vidrio en la mitad de arriba y un reflejo de luz abajo
        out.append(f'<g clip-path="url(#c{i})"><ellipse cx="{f(trazos[i][1] + 60)}" cy="60" rx="120" ry="58" fill="url(#gloss)"/>'
                   f'<rect x="{f(trazos[i][1] - 20)}" y="160" width="200" height="30" fill="#fff" opacity=".12"/></g>')
    out.append('</g>')
    out.append('</svg>')
    return "\n".join(out) + "\n"


if __name__ == "__main__":
    for nombre, txt in (("logo.svg", logo()), ("logo-chico.svg", logo(chico=True)), ("alo-letras.svg", letras())):
        with open(os.path.join(RAIZ, "img", nombre), "w", encoding="utf-8") as fh:
            fh.write(txt)
        print("img/" + nombre, len(txt), "bytes")

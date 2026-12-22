#!/usr/bin/env python3
"""ALÓ! · scripts/logo3d/terminar.py — los últimos toques (sombra en el suelo, reflejo de vidrio en las letras) y todos los tamaños.
   Uso: python3 terminar.py CARPETA_CON_logo.png_chico.png_letras.png   → img/logo.png, img/logo-chico.png, img/alo-letras.png, img/iconos/"""
import os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageEnhance
AQUI = os.path.dirname(os.path.abspath(__file__)); IMG = os.path.join(AQUI, "..", "..", "img"); D = sys.argv[1]


def abrir(n):
    return Image.open(os.path.join(D, n)).convert("RGBA")


def cuadrar(im, margen=.02):
    im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 6 else 0).getbbox())
    l = round(max(im.size) * (1 + margen * 2)); o = Image.new("RGBA", (l, l)); o.paste(im, ((l - im.width) // 2, (l - im.height) // 2)); return o


def sombra(im, fuerza=.5, baja=.05, alto=.10):
    """la sombra suave donde se apoya"""
    w, h = im.size; o = Image.new("RGBA", (w, round(h * (1 + baja))))
    s = Image.new("L", o.size); ImageDraw.Draw(s).ellipse((w * .07, h * (1 - alto * .75), w * .93, h * (1 + baja * .7)), fill=round(255 * fuerza))
    s = s.filter(ImageFilter.GaussianBlur(w * .018)); o.putalpha(s); o.alpha_composite(im, (0, 0)); return o


def vidrio(im, fuerza=.30):
    """el brillo de arriba, curvo, solo sobre el color"""
    w, h = im.size; m = Image.new("L", im.size); d = ImageDraw.Draw(m); d.ellipse((-w * .25, -h * 1.02, w * 1.25, h * .60), fill=255)
    g = Image.linear_gradient("L").resize(im.size); m = ImageChops.multiply(m.filter(ImageFilter.GaussianBlur(h * .006)), ImageChops.invert(g))
    m = ImageChops.multiply(m, im.getchannel("A")).point(lambda v: round(v * fuerza)); b = Image.new("RGBA", im.size, (255, 255, 255, 0)); b.putalpha(m); o = im.copy(); o.alpha_composite(b); return o


def afinar(im, n):
    c = im.resize((n, n), Image.LANCZOS)
    return ImageEnhance.Sharpness(c).enhance(1.0 if n > 200 else 1.25 if n > 64 else 1.6)


logo, chico, letras = cuadrar(sombra(cuadrar(abrir("logo.png")))), cuadrar(abrir("chico.png"), .01), abrir("letras.png")
letras = vidrio(letras.crop(letras.getchannel("A").point(lambda v: 255 if v > 6 else 0).getbbox()))
w, h = letras.size; m = round(h * .09); base = Image.new("RGBA", (w + 2 * m, h + 2 * m)); s = Image.new("L", base.size); s.paste(letras.getchannel("A").point(lambda v: round(v * .55)), (m + m // 4, m + m // 3))
base.putalpha(s.filter(ImageFilter.GaussianBlur(m * .32))); base.alpha_composite(letras, (m, m)); letras = base
g = lambda im, n, **k: im.save(os.path.join(IMG, n), optimize=True, **k)
os.makedirs(os.path.join(IMG, "iconos"), exist_ok=True)
def envolver(im, ancho, nombre):
    """en webp, y también adentro de un .svg con el nombre de siempre (así todo lo que ya usaba img/logo.svg sigue igual)"""
    import base64
    alto = round(ancho * im.height / im.width); r = os.path.join(IMG, nombre + ".webp")
    im.resize((ancho, alto), Image.LANCZOS).save(r, quality=92, method=6)
    b = base64.b64encode(open(r, "rb").read()).decode()
    open(os.path.join(IMG, nombre + ".svg"), "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {ancho} {alto}" width="{ancho}" height="{alto}"><title>Aló!</title><image width="{ancho}" height="{alto}" href="data:image/webp;base64,{b}"/></svg>\n')


envolver(logo, 640, "logo"); envolver(chico, 256, "logo-chico"); envolver(letras, 900, "alo-letras")
for n in (16, 24, 32, 48, 64, 72, 96, 128, 144, 192, 256, 512):
    g(afinar(chico if n < 72 else logo, n), f"iconos/alo-{n}.png")
print("listo", logo.size, chico.size, letras.size)

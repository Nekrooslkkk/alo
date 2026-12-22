#!/usr/bin/env python3
"""ALÓ! · scripts/logo3d/logo3d.py — el logo y las letras de Aló!, modelados en 3D (Blender) y no dibujados con dos líneas.

Un teléfono de disco de verdad, descolgado: el cuerpo de baquelita negra con su cuna arriba, la rueda de cromo con sus diez
hoyos y los números debajo, el tope de metal. En la cara, dos celulares táctiles de 2011 (tipo Galaxy S2, con botón físico)
son los ojos, y el auricular, con su cordón enrulado, es la sonrisa. Las letras: Caudex (OFL), esa romana con trazo de pluma
de las marcas de los 90, en relieve y vidriadas.

  pip install bpy pillow numpy        (Blender como librería de Python 3.13)
  python3 scripts/logo3d/logo3d.py logo|chico|letras SALIDA.png [ancho] [muestras]
"""
import math, os, sys, tempfile
import bpy
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
LETRA = os.path.join(AQUI, "Caudex-Bold.ttf")
que, salida = sys.argv[1], os.path.abspath(sys.argv[2])
ancho = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
muestras = int(sys.argv[4]) if len(sys.argv) > 4 else 96

bpy.ops.wm.read_factory_settings(use_empty=True)
esc = bpy.context.scene
col = esc.collection


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c) + (1,)


def material(nombre, color, metal=0.0, rugoso=.2, capa=0.0, brilla=None, fuerza=1.0, imagen=None):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(color)
    b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = metal, rugoso
    b.inputs["Coat Weight"].default_value, b.inputs["Coat Roughness"].default_value = capa, .03
    if brilla:
        b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = srgb(brilla), fuerza
    if imagen:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(imagen)
        t.extension = "CLIP"
        m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
        m.node_tree.links.new(t.outputs["Color"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = fuerza
    return m


def poner(ob, mat, suave=True, bisel=0.0, pasos=4):
    ob.data.materials.append(mat) if hasattr(ob.data, "materials") else None
    if bisel:
        x = ob.modifiers.new("bisel", "BEVEL")
        x.width, x.segments, x.limit_method, x.angle_limit = bisel, pasos, "ANGLE", math.radians(35)
        x.harden_normals = False
    if suave and ob.type == "MESH":
        for p in ob.data.polygons:
            p.use_smooth = True
        n = ob.modifiers.new("normales", "WEIGHTED_NORMAL")
        n.keep_sharp = True
    return ob


def cilindro(r, alto, z, mat, x=0, y=0, bisel=0.0, lados=128, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=lados, radius=r, depth=alto, location=(x, y, z))
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=lados, radius1=r, radius2=r2, depth=alto, location=(x, y, z))
    return poner(bpy.context.object, mat, bisel=bisel)


def rueda(rm, rn, z, mat, x=0, y=0):
    bpy.ops.mesh.primitive_torus_add(major_radius=rm, minor_radius=rn, major_segments=160, minor_segments=32, location=(x, y, z))
    return poner(bpy.context.object, mat)


def placa(puntos, alto, z, mat, bisel=.05, pasos=6):
    """una figura plana (lista de puntos) con espesor y cantos redondeados"""
    c = bpy.data.curves.new("placa", "CURVE")
    c.dimensions, c.fill_mode, c.extrude, c.bevel_depth, c.bevel_resolution = "2D", "BOTH", max(0, alto / 2 - bisel), bisel, pasos
    s = c.splines.new("BEZIER")
    s.bezier_points.add(len(puntos) - 1)
    for p, (co, h1, h2) in zip(s.bezier_points, puntos):
        p.co, p.handle_left, p.handle_right = (*co, 0), (*h1, 0), (*h2, 0)
    s.use_cyclic_u = True
    ob = bpy.data.objects.new("placa", c)
    ob.location.z = z
    col.objects.link(ob)
    c.materials.append(mat)
    return ob


def redondeado(w, h, r, k=.5523):
    """rectángulo de esquinas redondas, como puntos bezier"""
    w, h = w / 2, h / 2
    p = []
    for cx, cy, a in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
        for i in (0, 90):
            t = math.radians(a + i)
            x, y = cx + r * math.cos(t), cy + r * math.sin(t)
            tx, ty = -math.sin(t) * r * k, math.cos(t) * r * k
            recto = .15
            p.append(((x, y), (x - tx, y - ty) if i else (x + math.sin(t) * recto, y - math.cos(t) * recto), (x - math.sin(t) * recto, y + math.cos(t) * recto) if i else (x + tx, y + ty)))
    return p


def tubo(puntos, r, mat, cierre=False, radios=None):
    c = bpy.data.curves.new("tubo", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u, c.use_fill_caps = "3D", r, 10, 24, True
    s = c.splines.new("NURBS")
    s.points.add(len(puntos) - 1)
    for i, (p, q) in enumerate(zip(s.points, puntos)):
        p.co = (*q, 1)
        p.radius = radios[i] if radios else 1
    s.use_endpoint_u, s.order_u, s.use_cyclic_u = True, 4, cierre
    ob = bpy.data.objects.new("tubo", c)
    col.objects.link(ob)
    c.materials.append(mat)
    return ob


def texto(t, tam, x, y, z, mat, grueso=.004, bisel=0.0, pasos=3, letra=LETRA, giro=0):
    c = bpy.data.curves.new("texto", "FONT")
    c.body, c.size, c.extrude, c.bevel_depth, c.bevel_resolution = t, tam, grueso, bisel, pasos
    c.font = bpy.data.fonts.load(letra, check_existing=True)
    c.align_x, c.align_y = "CENTER", "CENTER"
    ob = bpy.data.objects.new("texto", c)
    ob.location, ob.rotation_euler.z = (x, y, z), giro
    col.objects.link(ob)
    c.materials.append(mat)
    return ob


# ---------- los ojos: la pantalla del celular, con un ojo de verdad adentro ----------
def pantalla(mira):
    W, H = 480, 800
    f = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(f)
    for y in range(H):
        k = y / H
        d.line((0, y, W, y), fill=tuple(int(a + (b - a) * k) for a, b in zip((214, 240, 255), (96, 176, 236))))
    n = f.resize((W * 2, H * 2))
    d = ImageDraw.Draw(n)
    cx, cy = W + mira, int(H * 1.0)
    def c(r, relleno):
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=relleno)
    c(440, (255, 255, 255))
    c(330, (6, 74, 30))
    for i in range(60):  # el iris, con sus vetas
        a = math.radians(i * 6)
        d.line((cx + 120 * math.cos(a), cy + 120 * math.sin(a), cx + 315 * math.cos(a), cy + 315 * math.sin(a)), fill=(60 + (i % 3) * 38, 200 - (i % 4) * 18, 70 + (i % 5) * 12), width=22)
    n = n.filter(ImageFilter.GaussianBlur(5))
    d = ImageDraw.Draw(n)
    c(196, (3, 8, 5))
    d.ellipse((cx - 215, cy - 255, cx - 45, cy - 95), fill=(255, 255, 255))
    d.ellipse((cx + 90, cy + 90, cx + 150, cy + 150), fill=(190, 255, 205))
    n = n.filter(ImageFilter.GaussianBlur(2)).resize((W, H), Image.LANCZOS)
    r = os.path.join(tempfile.mkdtemp(), f"ojo{mira}.png")
    n.save(r)
    return r


def celular(x, y, z, giro, incl, mira, k=1.0):
    antes = set(bpy.data.objects)
    marco, frente, metal = MAT["cromo"], MAT["vidrio_negro"], MAT["cromo2"]
    placa(redondeado(.50, .92, .085), .085, 0, marco, bisel=.022)
    placa(redondeado(.465, .885, .07), .03, .036, frente, bisel=.010)
    w, h = .405, .62
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, .035, .0525))
    p = bpy.context.object
    p.scale = (w, h, 1)
    p.data.materials.append(material("ojo", "#ffffff", rugoso=.05, capa=1, imagen=pantalla(mira), fuerza=.85))
    placa(redondeado(.115, .055, .02), .022, .049, metal, bisel=.006).location = (0, -.363, .049)  # el botón físico
    placa(redondeado(.115, .017, .008), .010, .051, metal, bisel=.003).location = (0, .397, .051)  # el parlante
    cilindro(.011, .008, .051, MAT["lente"], x=.12, y=.397, lados=24)  # la cámara de adelante
    padre = bpy.data.objects.new("celu", None)
    col.objects.link(padre)
    for ob in set(bpy.data.objects) - antes - {padre}:
        ob.parent = padre
    padre.location, padre.rotation_euler, padre.scale = (x, y, z), (incl, 0, giro), (k, k, k)


MAT = {}


def materiales():
    MAT.update(
        baquelita=material("baquelita", "#14141b", rugoso=.12, capa=1), cromo=material("cromo", "#e6eaf0", metal=1, rugoso=.09), cromo2=material("cromo2", "#aeb6c0", metal=1, rugoso=.22),
        rueda=material("rueda", "#eef1f5", metal=1, rugoso=.12, capa=1), marfil=material("marfil", "#fbf6e6", rugoso=.35, capa=.6), tinta=material("tinta", "#101014", rugoso=.5),
        rubi=material("rubi", "#c80a1e", rugoso=.10, capa=1), esmeralda=material("esmeralda", "#1fa52c", rugoso=.10, capa=1), vidrio_negro=material("vidrio_negro", "#050608", rugoso=.04, capa=1), lente=material("lente", "#1b3a66", rugoso=.05, capa=1),
        oscuro=material("oscuro", "#050507", rugoso=.6), dorado=material("dorado", "#e8b64a", metal=1, rugoso=.18))


def telefono(cuerpo=True):
    if cuerpo:
        # el cuerpo: base ancha, hombros curvos y la cuna donde iba colgado el auricular
        p = [((-1.52, -1.52), (-1.52, -1.60), (-1.52, -1.30)), ((-1.30, -.10), (-1.44, -.70), (-1.16, .52)), ((-.92, 1.18), (-1.10, .95), (-.74, 1.36)), ((0, 1.36), (-.40, 1.36), (.40, 1.36)),
             ((.92, 1.18), (.74, 1.36), (1.10, .95)), ((1.30, -.10), (1.16, .52), (1.44, -.70)), ((1.52, -1.52), (1.52, -1.30), (1.52, -1.60)), ((1.36, -1.66), (1.46, -1.66), (.9, -1.66)), ((-1.36, -1.66), (-.9, -1.66), (-1.46, -1.66))]
        placa(p, .95, -.62, MAT["baquelita"], bisel=.20, pasos=12)
        placa([((x * 1.045, y * 1.03 - .01), (a * 1.045, b * 1.03 - .01), (c * 1.045, d * 1.03 - .01)) for (x, y), (a, b), (c, d) in p], .16, -.84, MAT["cromo"], bisel=.07, pasos=10)
        for s in (-1, 1):  # la cuna: dos orejas de cromo por lado
            for dx in (.50, .88):
                placa(redondeado(.17, .46, .075), .34, -.55, MAT["baquelita"], bisel=.06, pasos=8).location = (s * dx, 1.44, -.52)
            cilindro(.075, .16, -.5, MAT["cromo"], x=s * .69, y=1.40, bisel=.02, lados=48).rotation_euler = (math.radians(90), 0, 0)
    # el disco
    cilindro(1.16, .16, -.10, MAT["baquelita"], bisel=.05, lados=192)
    rueda(1.13, .055, -.02, MAT["cromo"])
    cilindro(1.07, .04, -.03, MAT["marfil"], lados=192)
    RH, rh = .872, .146  # dónde van los hoyos y de qué porte
    ang = [math.radians(62 + 29.2 * i) for i in range(10)]
    for i, a in enumerate(ang):
        texto(str((i + 1) % 10), .205, RH * math.cos(a), RH * math.sin(a), -.004, MAT["tinta"], grueso=.004, letra=LETRA)
    # la rueda de cromo con sus diez hoyos
    bpy.ops.mesh.primitive_cylinder_add(vertices=256, radius=1.045, depth=.075, location=(0, 0, .055))
    r = bpy.context.object
    cortes = []
    for a in ang:
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=rh, depth=.4, location=(RH * math.cos(a), RH * math.sin(a), .05))
        cortes.append(bpy.context.object)
    bpy.ops.object.select_all(action="DESELECT")
    for c in cortes:
        c.select_set(True)
    bpy.context.view_layer.objects.active = cortes[0]
    bpy.ops.object.join()
    k = bpy.context.object
    m = r.modifiers.new("hoyos", "BOOLEAN")
    m.object, m.operation, m.solver = k, "DIFFERENCE", "EXACT"
    bpy.context.view_layer.objects.active = r
    bpy.ops.object.modifier_apply(modifier="hoyos")
    bpy.data.objects.remove(k)
    poner(r, MAT["rueda"], bisel=.014, pasos=3)
    for a in ang:
        rueda(rh, .016, .093, MAT["cromo"], RH * math.cos(a), RH * math.sin(a))
    # el tope de metal
    a = math.radians(-17)
    t = tubo([(1.20 * math.cos(a), 1.20 * math.sin(a), .02), (1.16 * math.cos(a), 1.16 * math.sin(a), .20), (.96 * math.cos(a), .96 * math.sin(a), .23), (.74 * math.cos(a - .12), .74 * math.sin(a - .12), .15)], .042, MAT["cromo"], radios=[1.2, 1.15, 1, .7])
    # la cara: un domo esmeralda en el medio
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=.70, location=(0, 0, .05))
    d = bpy.context.object
    d.scale.z = .26
    poner(d, MAT["esmeralda"])
    rueda(.703, .032, .085, MAT["cromo"])


def cara():
    celular(-.292, .185, .30, math.radians(8), math.radians(-6), 30, .86)
    celular(.292, .185, .30, math.radians(-8), math.radians(-6), -30, .86)
    # la sonrisa: el auricular
    mango = [(-.70, -.27, .31), (-.62, -.46, .40), (-.36, -.665, .46), (0, -.735, .48), (.36, -.665, .46), (.62, -.46, .40), (.70, -.27, .31)]
    tubo(mango, .105, MAT["rubi"], radios=[1.05, 1.12, 1.05, 1.0, 1.05, 1.12, 1.05])
    for s in (-1, 1):
        for r, r2, alto, dz, mat, b in ((.205, .175, .13, 0, "rubi", .03), (.215, .215, .055, -.085, "rubi", .02), (.150, .150, .02, .072, "cromo2", .006)):
            ob = cilindro(r, alto, 0, MAT[mat], bisel=b, lados=96, r2=r2 if r2 != r else None)
            g = math.radians(28) * s
            ob.rotation_euler = (math.radians(24), g * .55, 0)
            n = ob.rotation_euler.to_matrix() @ Vector((0, 0, 1))
            ob.location = Vector((s * .735, -.175, .345)) + n * dz
        for i in range(7):  # los hoyitos por donde se habla y se escucha
            a = i * math.tau / 6
            q = Vector((.075 * math.cos(a), .075 * math.sin(a), .086)) if i < 6 else Vector((0, 0, .086))
            e = cilindro(.017, .01, 0, MAT["oscuro"], lados=20)
            e.rotation_euler = (math.radians(24), math.radians(28) * s * .55, 0)
            e.location = Vector((s * .735, -.175, .345)) + e.rotation_euler.to_matrix() @ q
    if que == "chico":
        return  # en 24 píxeles el cordón es puro ruido
    # el cordón enrulado
    guia = [Vector(v) for v in ((.80, -.33, .30), (1.02, -.62, .34), (1.16, -.98, .30), (1.02, -1.36, .20), (.72, -1.55, .02))]
    n, vueltas, pts = 420, 21, []
    def en(t):
        k = min(int(t * (len(guia) - 1)), len(guia) - 2)
        u = t * (len(guia) - 1) - k
        p0, p1, p2, p3 = guia[max(k - 1, 0)], guia[k], guia[k + 1], guia[min(k + 2, len(guia) - 1)]
        return .5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3)
    for i in range(n):
        t = i / (n - 1)
        p, q = en(t), en(min(1, t + .004)) - en(max(0, t - .004))
        q.normalize()
        l = q.cross(Vector((0, 0, 1))).normalized()
        u = l.cross(q)
        a = t * vueltas * math.tau
        r = .062 * min(1, t * 9, (1 - t) * 9 + .1)
        pts.append(tuple(p + l * math.cos(a) * r + u * math.sin(a) * r))
    tubo(pts, .021, MAT["rubi"])


def luces(fuerza=1.0):
    def area(x, y, z, sx, sy, w, color="#ffffff", hacia=(0, 0, 0)):
        l = bpy.data.lights.new("luz", "AREA")
        l.shape, l.size, l.size_y, l.energy, l.color = "RECTANGLE", sx, sy, w * fuerza, srgb(color)[:3]
        ob = bpy.data.objects.new("luz", l)
        ob.location = (x, y, z)
        ob.rotation_euler = (Vector(hacia) - ob.location).to_track_quat("-Z", "Y").to_euler()
        col.objects.link(ob)
    area(-2.2, 4.2, 5.2, 4.4, 1.8, 420)               # la ventana grande de arriba: el brillo de los íconos de la época
    area(4.6, 1.0, 3.4, 1.0, 4.5, 170, "#cfe6ff")     # filo celeste a la derecha
    area(-4.8, -1.2, 2.6, 1.0, 4.0, 130, "#ffd2c2")   # filo cálido a la izquierda
    area(0, -4.6, 2.6, 4.5, .9, 90, "#ffe6d8")
    for s in (-1, 1):                                 # contraluz: el filo que lo separa de un fondo oscuro
        area(s * 4.4, 1.5, -.9, .7, 5, 260, "#dcebff", hacia=(s * 1.0, 0, -.5))
    area(0, 5.2, .2, 4, .6, 200, "#f4f8ff", hacia=(0, 1, -.4))
    w = bpy.data.worlds.new("mundo")
    esc.world = w
    w.use_nodes = True
    a = w.node_tree
    t, r, s = a.nodes.new("ShaderNodeTexGradient"), a.nodes.new("ShaderNodeValToRGB"), a.nodes.new("ShaderNodeTexCoord")
    m = a.nodes.new("ShaderNodeMapping")
    m.inputs["Rotation"].default_value = (0, 0, math.radians(90))
    a.links.new(s.outputs["Generated"], m.inputs["Vector"])
    a.links.new(m.outputs["Vector"], t.inputs["Vector"])
    a.links.new(t.outputs["Color"], r.inputs["Fac"])
    e = r.color_ramp.elements
    e[0].color, e[1].color, e[0].position, e[1].position = srgb("#20242c"), srgb("#f2f6ff"), .35, .75
    a.links.new(r.outputs["Color"], a.nodes["Background"].inputs["Color"])
    a.nodes["Background"].inputs["Strength"].default_value = .75 * fuerza


def camara(escala, y=0.0, incl=9, proporcion=1.0):
    c = bpy.data.cameras.new("camara")
    c.type, c.lens = "PERSP", 95
    ob = bpy.data.objects.new("camara", c)
    d = escala * 95 / 36
    a = math.radians(incl)
    ob.location = (0, y + math.sin(a) * d, math.cos(a) * d)  # se mira un poco desde arriba, como un teléfono en la mesa
    ob.rotation_euler = (-a, 0, 0)
    col.objects.link(ob)
    esc.camera = ob
    esc.render.resolution_x, esc.render.resolution_y = ancho, round(ancho / proporcion)


def letras():
    COLORES = ["#1557d6", "#d8121f", "#f0a400", "#14922a"]  # los de las marcas de esos años
    c = bpy.data.curves.new("medida", "FONT")
    c.font, c.size = bpy.data.fonts.load(LETRA), 2
    from PIL import ImageFont as F
    f = F.truetype(LETRA, 1000)
    x, partes = 0, []
    for i, t in enumerate("Aló!"):
        an = f.getlength(t) / 1000
        partes.append((t, x + an / 2))
        x += an - (.055 if t == "A" else .035)
    for i, (t, cx) in enumerate(partes):
        for grueso, bisel, corre, mat, z in ((.16, .050, 0, material("canto" + str(i), "#f4f6fa", metal=1, rugoso=.14), -.06), (.10, .034, 0, material("letra" + str(i), COLORES[i], rugoso=.09, capa=1), .13)):
            c = bpy.data.curves.new("letra", "FONT")
            c.body, c.size, c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = t, 2.0, grueso, bisel, 8, (.022 if z < 0 else -.030)
            c.font = bpy.data.fonts.load(LETRA, check_existing=True)
            c.align_x = "CENTER"
            ob = bpy.data.objects.new("letra", c)
            ob.location = ((cx - x / 2) * 2.0 * 1.0, -.62, z)
            col.objects.link(ob)
            c.materials.append(mat)


materiales()
if que == "letras":
    letras()
    luces(1.0)
    camara(4.55, .135, 10, 2.12)
else:
    telefono(que == "logo")
    cara()
    luces()
    if que == "logo":
        camara(3.66, -.085, 9)
    else:
        camara(2.62, -.03, 7)  # el chico: solo el disco, para 16 a 48 píxeles

r = esc.render
r.engine, r.film_transparent, r.filepath = "CYCLES", True, salida
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGBA", "8"
esc.cycles.samples, esc.cycles.use_denoising, esc.cycles.device = muestras, True, "CPU"
esc.view_settings.view_transform, esc.view_settings.look = "Standard", "None"
esc.view_settings.exposure = -.15
bpy.ops.render.render(write_still=True)
print("listo", salida)

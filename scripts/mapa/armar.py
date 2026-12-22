#!/usr/bin/env python3
"""ALÓ! · scripts/mapa/armar.py — arma los datos del mapa de Aló! (carpeta mapa/) desde OpenStreetMap (© colaboradores, ODbL).

  autos.bin.gz     la red de calles para auto y bici: sentidos, calles privadas, giros prohibidos, reversibles con su horario,
                   semáforos, velocidades, autopistas con TAG
  lugares.json.gz  las calles con sus números, y los lugares con nombre, para buscar sin preguntarle a nadie

  pip install osmium numpy scipy;  python3 scripts/mapa/armar.py Santiago.osm.pbf rm.geojson mapa/
Extracto: https://download.bbbike.org/osm/bbbike/Santiago/Santiago.osm.pbf · comunas: github.com/caracena/chile-geojson (13.geojson)"""
import collections, gzip, json, math, re, struct, sys
import numpy as np, osmium

PBF, COMUNAS, SAL = sys.argv[1:4]
# clase: (velocidad si no hay letrero, ¿autos?, ¿bici?)
CLASES = ["motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link", "secondary", "secondary_link", "tertiary", "tertiary_link", "unclassified", "residential", "living_street", "service", "track", "cycleway", "pedestrian"]
VEL = dict(zip(CLASES, [100, 60, 80, 50, 50, 40, 50, 35, 45, 30, 40, 30, 18, 14, 12, 15, 6]))
CIERRA = {"bollard", "block", "cycle_barrier", "jersey_barrier", "log", "debris", "chain", "swing_gate", "kissing_gate", "turnstile", "full-height_turnstile", "bus_trap", "sump_buster", "height_restrictor_low", "planter"}
PORTON = {"gate", "lift_gate", "sliding_gate", "hampshire_gate", "entrance_gate", "security_gate"}
PRIVADO = {"private", "customers", "permit", "residents", "delivery", "destination", "permissive_private", "passengers", "employees"}
DIAS = {"Mo": 0, "Tu": 1, "We": 2, "Th": 3, "Fr": 4, "Sa": 5, "Su": 6}


def dias(t):
    m = 0
    for x in re.split(r"[,\s]+", t.replace("PH", "").replace("Fri", "Fr").replace("Mon", "Mo")):
        a = x.split("-")
        if a[0] not in DIAS: continue
        i, j = DIAS[a[0]], DIAS.get(a[-1], DIAS[a[0]])
        while True:
            m |= 1 << i
            if i == j: break
            i = (i + 1) % 7
    return m or 127


def reglas(t):
    """"yes @ (Mo-Fr 07:30-10:00;PH off); -1 @ (Mo-Fr 17:00-21:00)" → [(valor, días, desde, hasta)…] en minutos"""
    out = []
    for v, cuando in re.findall(r"([\w-]+)\s*@\s*\(([^)]*)\)", t or ""):
        cuando = re.sub(r";\s*PH off", "", cuando)
        d = dias(re.split(r"\d", cuando)[0])
        hs = re.findall(r"(\d{1,2}):(\d\d)\s*-\s*(\d{1,2}):(\d\d)", cuando)
        for h in hs or [("0", "0", "24", "0")]:
            out.append((v, d, int(h[0]) * 60 + int(h[1]), int(h[2]) * 60 + int(h[3])))
    return out


class Leer(osmium.SimpleHandler):
    def __init__(s):
        super().__init__()
        s.vias, s.uso, s.puertas, s.semaforo, s.restr, s.num, s.lugares = [], collections.Counter(), {}, set(), [], [], []

    def node(s, n):
        t = n.tags
        b = t.get("barrier")
        if b:
            ac = t.get("motor_vehicle") or t.get("vehicle") or t.get("access")
            if b in CIERRA and ac not in ("yes", "permissive"): s.puertas[n.id] = 2
            elif b in PORTON and ac not in ("yes", "permissive", "public"): s.puertas[n.id] = 2 if ac == "no" else 1
        if t.get("highway") == "traffic_signals": s.semaforo.add(n.id)
        s.lugar(t, n.location.lon, n.location.lat)

    def lugar(s, t, x, y):
        if "addr:housenumber" in t and "addr:street" in t: s.num.append((t["addr:street"], t["addr:housenumber"], x, y))
        n = t.get("name")
        if not n: return
        for k in ("amenity", "shop", "tourism", "leisure", "office", "railway", "healthcare", "historic", "place"):
            v = t.get(k)
            if v and not (k == "railway" and v not in ("station", "halt")) and not (k == "place" and v not in ("square", "neighbourhood", "suburb", "city", "town", "village", "hamlet", "quarter")) and v not in ("parking", "bench", "tram_stop", "subway_entrance"):
                s.lugares.append((n, k + "/" + v, x, y)); return

    def way(s, w):
        t = w.tags
        h = t.get("highway")
        try:
            if h in VEL and t.get("area") != "yes":
                s.vias.append(dict(id=w.id, h=h, n=[(x.ref, x.location.lon, x.location.lat) for x in w.nodes], name=t.get("name") or t.get("ref") or "", t={k: t[k] for k in ("oneway", "oneway:conditional", "junction", "access", "motor_vehicle", "vehicle", "motor_vehicle:conditional", "access:conditional", "maxspeed", "toll", "bicycle", "cycleway", "cycleway:left", "cycleway:right", "cycleway:both", "oneway:bicycle", "service", "motorcar") if k in t}))
                for i, x in enumerate(w.nodes): s.uso[x.ref] += 2 if i in (0, len(w.nodes) - 1) else 1
            elif "name" in t or "addr:housenumber" in t:
                p = [(x.location.lon, x.location.lat) for x in w.nodes]
                s.lugar(t, sum(a for a, _ in p) / len(p), sum(b for _, b in p) / len(p))
        except osmium.InvalidLocationError: pass

    def relation(s, r):
        t = r.tags
        if t.get("type") != "restriction": return
        q = t.get("restriction") or t.get("restriction:motorcar") or t.get("restriction:conditional")
        if not q or "bicycle" in (t.get("except") or "") and False: return
        m = {x.role: (x.type, x.ref) for x in r.members}
        if all(k in m for k in ("from", "to", "via")) and m["via"][0] == "n": s.restr.append((q, m["from"][1], m["via"][1], m["to"][1]))


L = Leer(); L.apply_file(PBF, locations=True)
print("vías", len(L.vias), "giros", len(L.restr), "números", len(L.num), "lugares", len(L.lugares))

# ---------- comunas ----------
polis = []
for f in json.load(open(COMUNAS))["features"]:
    g = f["geometry"]; nom = f["properties"].get("Comuna") or f["properties"].get("NOM_COM") or f["properties"].get("name")
    for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
        a = np.array(p[0])[:, :2]; polis.append((nom, a, a.min(0), a.max(0)))
nombres_com = sorted({p[0] for p in polis}); idx_com = {n: i for i, n in enumerate(nombres_com)}
cache = {}


def comuna(x, y):
    k = (round(x * 400), round(y * 400))
    if k not in cache:
        cache[k] = 255
        for n, a, lo, hi in polis:
            if lo[0] <= x <= hi[0] and lo[1] <= y <= hi[1]:
                x1, y1, x2, y2 = a[:-1, 0], a[:-1, 1], a[1:, 0], a[1:, 1]
                if (((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-15) + x1)).sum() % 2: cache[k] = idx_com[n]; break
    return cache[k]


# ---------- la red: cada vía se corta donde se cruza con otra, en los portones y donde hay un giro prohibido ----------
corte = {n for n, c in L.uso.items() if c > 1} | set(L.puertas) | {r[2] for r in L.restr}
nodo, nx, ny, nf = {}, [], [], []
KX, KY = 111320 * math.cos(math.radians(-33.45)), 110540


def nod(r, x, y):
    if r not in nodo:
        nodo[r] = len(nx); nx.append(round(x * 1e6)); ny.append(round(y * 1e6)); nf.append((1 if r in L.semaforo else 0) | L.puertas.get(r, 0) << 1)
    return nodo[r]


nombres, idn = [""], {"": 0}
reg, idr = [], {}
sa, sb, sl, sn, sc, sv, sf, sr, sg, geo, de_via = [], [], [], [], [], [], [], [], [0], bytearray(), collections.defaultdict(list)


def var(v):
    v = ~(v << 1) if v < 0 else v << 1
    while v >= 0x80: geo.append(v & 0x7f | 0x80); v >>= 7
    geo.append(v)


# banderas: 1 auto → · 2 auto ← · 4 bici → · 8 bici ← · 16 privada (solo si sales de ahí o vas para allá) · 32 TAG · 64 ciclovía · 128 rotonda
for w in L.vias:
    t, h = w["t"], w["h"]
    ac = t.get("motorcar") or t.get("motor_vehicle") or t.get("vehicle") or t.get("access")
    auto = h not in ("cycleway", "pedestrian") and ac not in ("no", "agricultural", "forestry", "emergency", "bus", "psv", "official")
    if h == "service" and t.get("service") == "emergency_access": auto = False
    bici = h not in ("motorway", "motorway_link", "trunk", "trunk_link") and t.get("bicycle") not in ("no", "use_sidepath") and (t.get("access") not in ("no",) or t.get("bicycle") in ("yes", "designated"))
    if h == "pedestrian" and t.get("bicycle") not in ("yes", "designated", "permissive"): bici = False
    priv = ac in PRIVADO or (h == "service" and t.get("service") in ("parking_aisle", "driveway", "drive-through"))
    ow = t.get("oneway") or ("yes" if h in ("motorway", "motorway_link") or t.get("junction") in ("roundabout", "circular") else "no")
    ida, vuelta = ow != "-1", ow not in ("yes", "true", "1", "alternating", "reversible")
    ciclo = h == "cycleway" or any(t.get(k) in ("track", "lane", "opposite_track", "opposite_lane") for k in ("cycleway", "cycleway:left", "cycleway:right", "cycleway:both"))
    f = (1 if auto and ida else 0) | (2 if auto and vuelta else 0) | (4 if bici and ida else 0) | (8 if bici and (vuelta or t.get("oneway:bicycle") == "no") else 0) | (16 if priv else 0) | (32 if t.get("toll") == "yes" else 0) | (64 if ciclo else 0) | (128 if t.get("junction") == "roundabout" else 0)
    if not f & 15 and not (h == "pedestrian" and w["name"]): continue  # un paseo peatonal no se maneja, pero sirve para buscar «Alameda con Ahumada»
    m = re.match(r"\d+", t.get("maxspeed", "")); v = min(120, int(m.group())) if m else VEL[h]
    if h in ("living_street", "service"): v = min(v, 30)
    # lo que cambia según la hora: [qué, días, desde, hasta]. qué: 0 cerrada · 1 solo → · 2 solo ← · 3 los dos sentidos · 4 solo residentes
    rs = [({"yes": 1, "-1": 2, "no": 3}.get(v2), d, a, b) for v2, d, a, b in reglas(t.get("oneway:conditional"))]
    rs += [({"no": 0, "destination": 4, "private": 4, "permit": 4}.get(v2), d, a, b) for k in ("motor_vehicle:conditional", "access:conditional") for v2, d, a, b in reglas(t.get(k))]
    rs = [r for r in rs if r[0] is not None]
    k = json.dumps(rs)
    if rs and k not in idr: idr[k] = len(reg) + 1; reg.append(rs)
    if w["name"] not in idn: idn[w["name"]] = len(nombres); nombres.append(w["name"])
    p, ini = w["n"], 0
    for i in range(1, len(p)):
        if i < len(p) - 1 and p[i][0] not in corte: continue
        tr = p[ini:i + 1]; ini = i
        a, b = nod(*tr[0]), nod(*tr[-1])
        l = sum(math.hypot((q[1] - o[1]) * KX, (q[2] - o[2]) * KY) for o, q in zip(tr, tr[1:]))
        if l < .3 and a == b: continue
        s = len(sa); sa.append(a); sb.append(b); sl.append(max(1, min(65535, round(l)))); sn.append(idn[w["name"]]); sc.append(CLASES.index(h)); sv.append(v); sf.append(f); sr.append(idr.get(k, 0) if rs else 0)
        x0, y0 = nx[a], ny[a]
        for q in tr[1:-1]:
            x1, y1 = round(q[1] * 1e6), round(q[2] * 1e6); var(x1 - x0); var(y1 - y0); x0, y0 = x1, y1
        sg.append(len(geo)); de_via[w["id"]].append(s)

# ---------- giros prohibidos: (tramo de llegada, cruce, tramo de salida) ----------
en_nodo = collections.defaultdict(list)
for s in range(len(sa)): en_nodo[sa[s]].append(s); (sa[s] != sb[s]) and en_nodo[sb[s]].append(s)
giros = set()
for q, a, via, b in L.restr:
    if via not in nodo: continue
    n = nodo[via]
    fa, fb = [s for s in de_via.get(a, []) if n in (sa[s], sb[s])], [s for s in de_via.get(b, []) if n in (sa[s], sb[s])]
    q = q.split(" @")[0].strip()
    for x in fa:
        if q.startswith("no_"): giros |= {(x, n, y) for y in fb}
        elif q.startswith("only_") and fb: giros |= {(x, n, y) for y in en_nodo[n] if y not in fb and y != x}
giros = sorted(giros)
# ---------- ¿desde aquí se llega a toda la ciudad (y se vuelve)? las islas (estacionamientos sueltos, calles sin conectar) no sirven para partir
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
sk = np.zeros(len(sa), "u1")
for bit, ida, vuelta in ((1, 1, 2), (2, 4, 8)):
    o, d = [], []
    for s in range(len(sa)):
        a, b = sa[s], sb[s]
        if bit == 1 and (nf[a] >> 1 == 2 or nf[b] >> 1 == 2): continue
        if sf[s] & ida or (bit == 1 and sr[s] and sf[s] & 3): o.append(a); d.append(b)
        if sf[s] & vuelta or (bit == 1 and sr[s] and sf[s] & 3): o.append(b); d.append(a)
    _, c = connected_components(coo_matrix((np.ones(len(o), "u1"), (o, d)), shape=(len(nx), len(nx))), directed=True, connection="strong")
    g = np.bincount(c).argmax()
    for s in range(len(sa)):
        if sf[s] & (ida | vuelta) and c[sa[s]] == g and c[sb[s]] == g: sk[s] |= bit
    print("conectadas", bit, int((sk & bit > 0).sum()), "de", sum(1 for f in sf if f & (ida | vuelta)))
A = lambda l, d: np.array(l, dtype=d)
piezas = [("nx", A(nx, "<i4")), ("ny", A(ny, "<i4")), ("nf", A(nf, "u1")), ("sa", A(sa, "<u4")), ("sb", A(sb, "<u4")), ("sl", A(sl, "<u2")), ("sn", A(sn, "<u2" if len(nombres) < 65536 else "<u4")), ("sc", A(sc, "u1")), ("sv", A(sv, "u1")), ("sf", A(sf, "u1")), ("sr", A(sr, "u1" if len(reg) < 255 else "<u2")), ("sk", sk), ("sg", A(sg, "<u4")), ("geo", np.frombuffer(bytes(geo), dtype="u1")), ("ga", A([g[0] for g in giros], "<u4")), ("gn", A([g[1] for g in giros], "<u4")), ("gb", A([g[2] for g in giros], "<u4"))]
cab = json.dumps(dict(v=1, clases=CLASES, nombres=nombres, reglas=reg, piezas=[(n, a.dtype.str, len(a)) for n, a in piezas]), ensure_ascii=False, separators=(",", ":")).encode()
b = bytearray(struct.pack("<I", len(cab)) + cab)
for n, a in piezas:
    while len(b) % 8: b.append(0)
    b += a.tobytes()
gzip.GzipFile(SAL + "/autos.bin.gz", "wb", 9, mtime=0).write(bytes(b))
print("nodos", len(nx), "tramos", len(sa), "nombres", len(nombres), "giros", len(giros), "reglas de hora", len(reg), "bytes", len(b))

# ---------- para buscar: calles por comuna con sus números, y lugares ----------
norm = lambda t: re.sub(r"\s+", " ", re.sub(r"^(avda?|av|avenida|calle|pasaje|psje|pje)\.?\s+", "", t.lower().translate(str.maketrans("áéíóúüñ", "aeiouun")))).strip()
cal = {}
for s in range(len(sa)):
    n = nombres[sn[s]]
    if not n or CLASES[sc[s]] == "cycleway": continue
    x, y = nx[sa[s]] / 1e6, ny[sa[s]] / 1e6
    c = cal.setdefault((norm(n), comuna(x, y)), dict(n=collections.Counter(), l=0, p=[], num={}))
    c["n"][n] += sl[s]; c["l"] += sl[s]; c["p"].append((x, y))
for n, h, x, y in L.num:
    m = re.match(r"\d+", h.replace(".", ""))
    c = cal.get((norm(n), comuna(x, y)))
    if m and c is not None and int(m.group()) < 100000: c["num"].setdefault(int(m.group()), (x, y))


def cod(v):
    o, v = "", ~(v << 1) if v < 0 else v << 1
    while v >= 0x20: o += chr((0x20 | v & 0x1f) + 63); v >>= 5
    return o + chr(v + 63)


calles = []
for (k, c), d in cal.items():
    p = d["p"]; mx, my = sum(a for a, _ in p) / len(p), sum(b for _, b in p) / len(p); x, y = min(p, key=lambda q: (q[0] - mx) ** 2 + (q[1] - my) ** 2)
    e, a, b0, c0 = "", 0, round(x * 1e5), round(y * 1e5)
    for num, (u, v) in sorted(d["num"].items()):
        e += cod(num - a) + cod(round(u * 1e5) - b0) + cod(round(v * 1e5) - c0); a, b0, c0 = num, round(u * 1e5), round(v * 1e5)
    calles.append([d["n"].most_common(1)[0][0], c, round(x * 1e5), round(y * 1e5), round(d["l"]), e])
calles.sort(key=lambda c: -c[4])
tipos, vistos, lug = [], set(), []
for n, t, x, y in L.lugares:
    k = (norm(n), round(x * 1000), round(y * 1000))
    if k in vistos: continue
    vistos.add(k)
    if t not in tipos: tipos.append(t)
    lug.append([n, tipos.index(t), comuna(x, y), round(x * 1e5), round(y * 1e5)])
gzip.GzipFile(SAL + "/lugares.json.gz", "wb", 9, mtime=0).write(json.dumps(dict(v=1, comunas=nombres_com, tipos=tipos, calles=calles, lugares=lug), ensure_ascii=False, separators=(",", ":")).encode())
print("calles", len(calles), "con número", sum(bool(c[5]) for c in calles), "lugares", len(lug))

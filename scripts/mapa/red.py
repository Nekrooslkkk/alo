#!/usr/bin/env python3
"""ALÓ! · scripts/mapa/red.py — los horarios de las micros, el Metro y los trenes, por tipo de día (0.9.14.2).

Hasta la 0.9.14.1 el mapa solo sabía de lunes a jueves: un domingo a las 6:15 te mandaba a un Metro cerrado. Esto toma el horario oficial (GTFS del DTPM) y le suma
a cada recorrido lo de viernes, sábado, y domingo o feriado.

  python3 scripts/mapa/red.py GTFS_20261226.zip mapa/red.json.gz mapa/red-2612.json.gz
El GTFS vigente: https://www.dtpm.cl/index.php/gtfs-vigente

En cada recorrido:   f = cada cuántos segundos pasa, hora por hora (0 = no pasa)      v = cuánto demora esa hora, en % del tiempo base (t)
  sin apellido, de lunes a jueves · fv vv, viernes · fs vs, sábado · fd vd, domingo y feriado.    Si falta el de un día, es igual al de lunes a jueves; si es 0, ese día no pasa.

Primero vuelve a calcular lo de lunes a jueves y lo compara con lo que ya había: si no da lo mismo, algo cambió en la red y hay que mirarlo antes de publicar."""
import collections, csv, gzip, io, json, sys, zipfile

GTFS, VIEJO, NUEVO = sys.argv[1:4]
Z = zipfile.ZipFile(GTFS)
tabla = lambda f: csv.DictReader(io.TextIOWrapper(Z.open(f + ".txt"), encoding="utf-8-sig"))
seg = lambda t: sum(int(x) * m for x, m in zip(t.split(":"), (3600, 60, 1)))
red = json.load(gzip.open(VIEJO))
ids, rutas = red["paraderos"]["id"], red["rutas"]
pos = {s: i for i, s in enumerate(ids)}
corto = {r["route_id"]: r["route_short_name"] for r in tabla("routes")}
viaje = {t["trip_id"]: (corto[t["route_id"]], t["service_id"], t["trip_headsign"], int(t["direction_id"] or 0)) for t in tabla("trips")}
cada = collections.defaultdict(list)
for x in tabla("frequencies"): cada[x["trip_id"]].append((seg(x["start_time"]), seg(x["end_time"]), int(x["headway_secs"])))
paradas = collections.defaultdict(list)
for x in tabla("stop_times"): paradas[x["trip_id"]].append((int(x["stop_sequence"]), x["stop_id"], seg(x["arrival_time"]), seg(x["departure_time"])))
for t, v in paradas.items():
    v.sort(); paradas[t] = [x for i, x in enumerate(v) if not i or x[1] != v[i - 1][1]]  # el bus del aeropuerto trae el primer paradero repetido

# qué servicios corren cada tipo de día (las micros dicen L, S y D; el Metro, además, LJ, V y F)
DIAS = {"": {"L", "LJ"}, "v": {"L", "V"}, "s": {"S"}, "d": {"D", "F"}}
por = collections.defaultdict(list)
for t, (n, s, h, d) in viaje.items():
    if paradas.get(t): por[(n, tuple(x[1] for x in paradas[t]))].append(t)


def horario(viajes, base):
    """las 24 horas de un recorrido: cada cuánto pasa y cuánto demora"""
    sale, dura = [0.0] * 24, [0.0] * 24
    for t in viajes:
        p = paradas[t]; largo = p[-1][2] - p[0][2]
        if cada.get(t):
            for a, b, w in cada[t]:
                for h in range(24):
                    for dia in (0, 86400):  # «24:30» es la medianoche de la misma jornada
                        n = max(0, min(h * 3600 + 3600, b - dia) - max(h * 3600, a - dia)) / w
                        sale[h] += n; dura[h] += n * largo
        else:  # el Metro y los trenes dicen a qué hora sale cada uno
            h = p[0][3] // 3600 % 24; sale[h] += 1; dura[h] += largo
    f = [round(3600 / n) if n and 3600 / n <= 8000 else 0 for n in sale]  # menos de una cada dos horas y cuarto: esa hora no cuenta
    v = [round(d / n / base * 100) if n else 0 for d, n in zip(dura, sale)]
    if any(v):  # las horas sin servicio copian a la más cercana: el que sale a las 23:50 llega cuando ya no sale ninguno
        prim = next(x for x in v if x)
        for h in range(24): v[h] = v[h] or (v[h - 1] if h else prim)
    return f, v


igual, distinto, sin, hechos = 0, [], [], set()
for n, p in enumerate(red["patrones"]):
    k = (rutas[p["r"]][0], tuple(ids[i] for i in p["p"]))
    if k not in por: sin.append(k); continue
    hechos.add(k); base = p["t"][-1] or 1
    de = {d: [t for t in por[k] if viaje[t][1] in s] for d, s in DIAS.items()}
    f, v = horario(de[""], base)
    if f == p["f"]: igual += 1
    else: distinto.append((k[0], p["h"], len(p["p"]), p["f"], f))
    for d in "vsd":
        g, w = horario(de[d], base)
        if g == f and w == v: continue
        p["f" + d], p["v" + d] = (g, w) if any(g) else (0, 0)
print(f"{len(red['patrones'])} recorridos: {igual} dan lo mismo que antes de lunes a jueves, {len(distinto)} no, {len(sin)} no están en el horario oficial")
for x in distinto[:12]: print("  distinto:", *x)
for x in sin[:12]: print("  sin par:", x[0], len(x[1]), x[1][0], x[1][-1])

# los que solo existen otros días (los trenes cortos con que parte el Metro el fin de semana): un pedazo del recorrido grande
nuevos, sueltos = [], []
for k, ts in por.items():
    if k in hechos: continue
    n, s = k
    padre = next(((q, i) for q in red["patrones"] if rutas[q["r"]][0] == n and all(x in pos for x in s) for i in range(len(q["p"]) - len(s) + 1) if tuple(ids[z] for z in q["p"][i:i + len(s)]) == s), None)
    if not padre or len(s) < 2: sueltos.append((n, len(s), sorted({viaje[t][1] for t in ts}))); continue
    q, i = padre; j = i + len(s); t0 = paradas[ts[0]][0][2]; t = [x[2] - t0 for x in paradas[ts[0]]]
    r = dict(r=q["r"], d=q["d"], h=q["h"], x=q["x"], p=q["p"][i:j], t=t, m=[z - q["m"][i] for z in q["m"][i:j]], s=q["s"], i=q["i"][i:j])
    r["f"], r["v"] = horario([x for x in ts if viaje[x][1] in DIAS[""]], t[-1] or 1)
    if not any(r["v"]): r["v"] = [100] * 24
    for d in "vsd":
        g, w = horario([x for x in ts if viaje[x][1] in DIAS[d]], t[-1] or 1)
        if g != r["f"]: r["f" + d], r["v" + d] = (g, w) if any(g) else (0, 0)
    nuevos.append(r)
print(f"{len(nuevos)} recorridos que solo corren otros días; {len(sueltos)} que no se pudieron calzar", sueltos[:6])
if len(distinto) + len(sin) > len(red["patrones"]) * .01: sys.exit("cambió más del 1 % de la red: hay que rehacerla entera, no solo los horarios. No se escribió nada.")
red["patrones"] += nuevos

# ---------- lo que el archivo oficial trae mal, con su fuente ----------
# L1, domingos y feriados: desde la versión V158 (28 feb 2026) el archivo hace partir los trenes en Pajaritos y deja sin servicio a San Pablo y Neptuno. El planificador del
# propio Metro da ese viaje directo un domingo (Neptuno → Tobalaba, 20 estaciones, 26 min; visto el 31-12-2026), y hasta la V157 el archivo también lo decía.
#   https://www.metro.cl/el-viaje/planificador/?inicio=NP&fin=TB&horario=VALLE&dia=DF
ACORTADOS = [("L1", "d")]
for linea, d in ACORTADOS:
    for lado in (0, 1):
        de = [q for q in red["patrones"] if rutas[q["r"]][0] == linea and q["d"] == lado]
        largo = max(de, key=lambda q: len(q["p"]))
        if largo.get("f" + d, 1): print(f"  {linea} {lado}: el archivo ya trae el recorrido completo en «{d}». Saca esta corrección."); continue
        c = max((q for q in de if q.get("f" + d)), key=lambda q: sum(3600 / x for x in q["f" + d] if x))
        i = next(i for i in range(len(largo["p"])) if largo["p"][i:i + len(c["p"])] == c["p"]); mismo = largo["t"][i + len(c["p"]) - 1] - largo["t"][i]
        largo["f" + d], largo["v" + d] = c["f" + d], [round(x * c["t"][-1] / mismo) for x in c["v" + d]]
        c["f" + d] = c["v" + d] = 0
        print(f"  corregido {linea} {lado} en «{d}»: {len(c['p'])} → {len(largo['p'])} estaciones")
# y ninguna estación se puede quedar sin trenes un día entero
hay = collections.defaultdict(set)
for q in red["patrones"]:
    if rutas[q["r"]][4]:
        for d in ("", "v", "s", "d"):
            f = q.get("f" + d, q["f"])
            if f and any(f): hay[d] |= {(rutas[q["r"]][0], x) for x in q["p"]}
mudas = {d or "l": sorted({(l, red["paraderos"]["nom"][x]) for l, x in hay[""] - hay[d]}) for d in ("", "v", "s", "d")}
if any(mudas.values()): sys.exit(f"hay estaciones sin trenes algún día: {mudas}. Mírenlo en metro.cl o efe.cl antes de publicar. No se escribió nada.")
info = next(iter(tabla("feed_info")))
red["feed"], red["dia"] = info["feed_version"], "Lunes a jueves, viernes, sábado, domingo y feriados"
crudo = json.dumps(red, ensure_ascii=False, separators=(",", ":")).encode()
with open(NUEVO, "wb") as a, gzip.GzipFile(fileobj=a, mode="wb", compresslevel=9, mtime=0) as g: g.write(crudo)
print("escrito", NUEVO, len(crudo) >> 10, "KB")

"""Linhas de barco, aeroportos e paragens de autocarro, do OpenStreetMap (ODbL).

Gera apps/site/src/data/viagens.json (desenho das travessias no mapa composto) e apps/site/public/paragens/<ilha>.json.
Voltar a correr sempre que mudarem as posições em apps/site/src/data/mapa.ts. Para atualizar, apagar .cache/viagens-*.json.
"""
import json, math, re, urllib.parse, urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
SITE = HERE.parents[1] / "apps/site"
BOX = json.loads((SITE / "src/data/ilhas.json").read_text("utf8"))
AREA = "[out:json][timeout:90][bbox:36.8,-31.4,39.8,-24.9];"
QUERIES = {
    "linhas": AREA + "(nwr[amenity=ferry_terminal];nwr[aeroway=aerodrome];way[aeroway=runway];nwr[aeroway=terminal];nwr[route=ferry];);out tags geom;",
    "paragens": AREA + "(nwr[highway=bus_stop];nwr[amenity=taxi];nwr[amenity=bus_station];);out tags center;",
}


def osm(name):
    cache = HERE / f".cache/viagens-{name}.json"
    if not cache.exists():
        req = urllib.request.Request("https://overpass-api.de/api/interpreter", urllib.parse.urlencode({"data": QUERIES[name]}).encode(), {"User-Agent": "render-islands/1.0"})
        cache.write_bytes(urllib.request.urlopen(req, timeout=120).read())
    return json.loads(cache.read_text("utf8"))["elements"]


# --- composição do mapa, lida do próprio site
src = (SITE / "src/data/mapa.ts").read_text("utf8")
SPOTS = {m[1]: {"wide": json.loads(m[2]), "tall": json.loads(m[3])} for m in re.finditer(r'"?([\w-]+)"?: \{ wide: (\[[^]]+\]), tall: (\[[^]]+\]) \}', src)}
assert SPOTS.keys() >= BOX.keys()
COAST = {}
for i, b in BOX.items():
    a = np.asarray(Image.open(SITE / f"public/ilhas/{i}-320.webp").convert("RGBA"))[..., 3] > 128
    pad = np.pad(a, 1)
    inner = pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:]
    y, x = np.nonzero(a & ~inner)  # só a linha de costa
    COAST[i] = (b["w"] + (x + 0.5) / a.shape[1] * (b["e"] - b["w"]), b["n"] - (y + 0.5) / a.shape[0] * (b["n"] - b["s"]), a)


def place(i, form, lon, lat):
    b, (cx, cy, w) = BOX[i], SPOTS[i][form]
    h = w * b["height"] / b["width"]
    return cx - w / 2 + (lon - b["w"]) / (b["e"] - b["w"]) * w, cy - h / 2 + (b["n"] - lat) / (b["n"] - b["s"]) * h


def warp(form, lon, lat):
    """Cada ponto do mar segue as ilhas à volta, tanto mais quanto mais perto: junto à costa a linha fica no sítio real."""
    total = np.zeros(2); weight = 0
    for i, (x, y, _) in COAST.items():
        d = math.sqrt(float(np.min(((x - lon) * 0.78) ** 2 + (y - lat) ** 2)))
        k = 1 / (d + 0.002) ** 3
        total += k * np.array(place(i, form, lon, lat)); weight += k
    return total / weight


def on_land(form, p):
    for i, (_, _, a) in COAST.items():
        (cx, cy, w), h = SPOTS[i][form], SPOTS[i][form][2] * BOX[i]["height"] / BOX[i]["width"]
        u, v = (p[0] - cx) / w + 0.5, (p[1] - cy) / h + 0.5
        if 0 <= u < 1 and 0 <= v < 1 and a[int(v * a.shape[0]), int(u * a.shape[1])]:
            return i
    return None


LAND = {f: np.concatenate([np.column_stack(place(i, f, x, y)) for i, (x, y, _) in COAST.items()]) for f in ("wide", "tall")}


def taut(form, pts):
    """Estica a linha como um fio que não toca na costa: um barco não anda aos esses."""
    pts, room, last = np.array(pts), {"wide": 9, "tall": 5}[form], len(pts) - 1
    for _ in range(900):
        pts[1:-1] = (pts[:-2] + pts[2:]) / 2
        for k in range(1, last):
            i = on_land(form, pts[k])
            if i:
                away = pts[k] - np.array(SPOTS[i][form][:2]); pts[k] += away / np.linalg.norm(away) * 2
                continue
            gap = pts[k] - LAND[form]; d = np.hypot(gap[:, 0], gap[:, 1]); n = int(np.argmin(d))
            want = room * min(1, min(k, last - k) / 5)  # junto aos portos pode encostar
            if d[n] < want: pts[k] = LAND[form][n] + gap[n] / d[n] * want
    return list(pts)


def km(points):
    return sum(math.hypot((b[0] - a[0]) * 111.32 * math.cos(math.radians(a[1])), (b[1] - a[1]) * 110.95) for a, b in zip(points, points[1:]))


def even(points, n):
    s = np.cumsum([0] + [math.hypot((b[0] - a[0]) * 0.78, b[1] - a[1]) for a, b in zip(points, points[1:])])
    t = np.linspace(0, s[-1], n)
    return list(zip(np.interp(t, s, [p[0] for p in points]), np.interp(t, s, [p[1] for p in points])))


PORT = {"Horta": "faial", "Madalena": "pico", "São Roque": "pico", "Velas": "sao-jorge", "Calheta": "sao-jorge", "Graciosa": "graciosa",
        "Praia da Vitória": "terceira", "Angra do Heroísmo": "terceira", "Santa Cruz das Flores": "flores", "Vila do Corvo": "corvo"}
SHOWN = {"Graciosa": "Praia da Graciosa"}
elements = osm("linhas")
minutes = lambda t: int(t["duration"][:2]) * 60 + int(t["duration"][3:])
legs = {}
for e in elements:
    t = e["tags"]
    if e["type"] == "way" and t.get("route") == "ferry" and t.get("operator") == "Atlânticoline":
        a, b = t["name"].split(" – ")
        g = [(p["lon"], p["lat"]) for p in e["geometry"]]
        # o sentido da linha: começa no porto do primeiro nome
        near = lambda p, port: min((n["lat"] - p[1]) ** 2 + (n["lon"] - p[0]) ** 2 for n in elements if n["type"] == "node" and n["tags"].get("name") == port)
        if near(g[0], a) > near(g[-1], a):
            g = g[::-1]
        season = t.get("opening_hours")
        assert season in (None, "Oct-May off"), season
        legs[a, b] = {"g": g, "min": minutes(t), "verao": season is not None}
        legs[b, a] = {**legs[a, b], "g": g[::-1]}
lines = {}
for e in elements:
    t = e["tags"]
    if e["type"] == "relation" and t.get("route") == "ferry":
        lines[t["name"].split(":")[0], t["from"], t["to"], minutes(t)] = t.get("opening_hours") is not None
trips = [(a, b, [], v["min"], v["verao"]) for (a, b), v in legs.items() if (b, a) not in list(legs)[: list(legs).index((a, b))]]
# viagens com escala, com a duração total que a linha indica
for via, line, a, b, total in ((["Madalena"], "Linha Verde", "Horta", "Velas", 135), (["Madalena", "Calheta"], "Linha Lilás", "Horta", "Angra do Heroísmo", 365),
                               (["São Roque", "Velas", "Graciosa"], "Linha Branca", "Horta", "Praia da Vitória", 555)):
    trips.append((a, b, via, total, lines[line, a, b, total]))

slug = lambda s: re.sub(r"[^a-z]+", "-", s.lower().translate(str.maketrans("áâãçéêíóôõú", "aaaceeiooou")))
out = []
drawn = {"wide": {}, "tall": {}}
for a, b, via, total, summer in trips:
    stops = [a, *via, b]
    g = [p for x, y in zip(stops, stops[1:]) for p in legs[x, y]["g"]]
    row = {"id": f"{slug(a)}-{slug(b)}", "de": SHOWN.get(a, a), "para": SHOWN.get(b, b), "ilhas": [PORT[a], PORT[b]], "escalas": [SHOWN.get(v, v) for v in via], "minutos": total, "km": round(km(g)), "verao": summer}
    for form in ("wide", "tall"):
        pts = [warp(form, *p) for p in even(g, 40 * (len(stops) - 1))]
        if not via: pts = taut(form, pts)
        drawn[form][a, b] = pts
        if via:  # as viagens com escala usam os mesmos traçados
            pts = [p for x, y in zip(stops, stops[1:]) for p in (drawn[form].get((x, y)) or drawn[form][y, x][::-1])]
        bad = [k for k, p in enumerate(pts) if 3 < k < len(pts) - 4 and on_land(form, p)]
        if bad: print("  passa em terra:", row["id"], form, len(bad), on_land(form, pts[bad[0]]))
        row[form] = [[round(float(v), 1) for v in p] for p in pts]
    out.append(row)
    print(row["id"], row["minutos"], "min", row["km"], "km", "verão" if summer else "todo o ano")

IATA = {"SMA": "santa-maria", "PDL": "sao-miguel", "TER": "terceira", "GRW": "graciosa", "SJZ": "sao-jorge", "PIX": "pico", "HOR": "faial", "FLW": "flores", "CVU": "corvo"}
centre = lambda e: ((e["bounds"]["minlat"] + e["bounds"]["maxlat"]) / 2, (e["bounds"]["minlon"] + e["bounds"]["maxlon"]) / 2)
airports = {}
for e in elements:
    t = e["tags"]
    if t.get("aeroway") == "aerodrome" and t.get("iata") in IATA:
        i = IATA[t["iata"]]; lat, lon = centre(e); b = BOX[i]
        assert b["s"] < lat < b["n"] and b["w"] < lon < b["e"], t["name"]
        airports[i] = {"iata": t["iata"], "nome": t["name"].replace("Aérodromo", "Aeródromo"), "lat": round(lat, 5), "lon": round(lon, 5)}
assert airports.keys() == BOX.keys()
stops = {i: [] for i in BOX}
for e in osm("paragens"):
    if e["tags"].get("highway") != "bus_stop": continue
    lat, lon = e.get("lat") or e["center"]["lat"], e.get("lon") or e["center"]["lon"]
    # Faial, Pico e São Jorge partilham retângulos: conta a costa mais próxima
    near = min(BOX, key=lambda i: float(np.min(((COAST[i][0] - lon) * 0.78) ** 2 + (COAST[i][1] - lat) ** 2)))
    stops[near].append([round(lat, 5), round(lon, 5)])
folder = SITE / "public/paragens"; folder.mkdir(exist_ok=True)
for i, s in stops.items():
    (folder / f"{i}.json").write_text(json.dumps(sorted(s), separators=(",", ":")), "utf8")
(SITE / "src/data/viagens.json").write_text(json.dumps({"travessias": out, "aeroportos": airports, "paragens": {i: len(s) for i, s in stops.items()}}, ensure_ascii=False, separators=(",", ":")) + "\n", "utf8")
print({i: len(s) for i, s in stops.items()})

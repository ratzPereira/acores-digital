"""As águas balneares oficiais dos Açores em 2026, e o mar aberto que cada uma tem em 36 direções.

    python praias.py

Nome, ilha, concelho e época: aguas-balneares-2026.json, transcrito do Jornal Oficial (I série, n.º 46, 7 de abril de 2026).
"apa" é a coordenada do serviço INSPIRE da APA, arredondada em muitos casos. "osm" é o mesmo local no OpenStreetMap (ODbL),
mais exato, escolhido à mão e visto na fotografia. "aproximado": as fontes não batem certo, ou só há uma e cai fora da costa.
Só entram praias da lista oficial: fora dela não há como garantir o nome, e a APA desaconselha o banho.

"aberto" é calculado aqui com o relevo Copernicus: um algarismo por cada 10 graus, de 0 (terra logo em frente) a 9 (20 km
ou mais de mar livre).
"""
import json
import re
import unicodedata
import urllib.parse

import numpy as np
import rasterio

from render import CACHE, HERE, META, cached

BOX = "36.9,-31.35,39.8,-24.9"
QUERY = f"""[out:json][timeout:50];(nwr["natural"="beach"]({BOX});nwr["leisure"~"swimming_area|bathing_place"]({BOX});nwr["ref:EU:bwid"]({BOX});nwr["leisure"="swimming_pool"]["name"]({BOX});
way(id:1177564648,1177564199););out center tags;"""
tiles = {}
for path in CACHE.glob("Copernicus_DSM_COG_10_*.tif"):
    with rasterio.open(path) as src:
        tiles[(int(np.floor(src.bounds.bottom + 0.01)), int(np.floor(src.bounds.left + 0.01)))] = (src.read(1), src.transform)


def is_land(lat, lon):
    out = np.zeros(lat.shape, bool)
    for (a, o), (z, tf) in tiles.items():
        inside = (np.floor(lat) == a) & (np.floor(lon) == o)
        if inside.any():
            c, r = ~tf * (lon[inside], lat[inside])
            out[inside] = z[np.clip(r.astype(int), 0, z.shape[0] - 1), np.clip(c.astype(int), 0, z.shape[1] - 1)] > 0.6
    return out


def around(lat, lon, km, deg):
    a = np.radians(deg)
    return lat + km * np.cos(a) / 111.2, lon + km * np.sin(a) / (111.32 * np.cos(np.radians(lat)))


def exposure(lat, lon):
    deg, km = np.meshgrid(np.arange(0, 360, 10), np.arange(0.03, 0.9, 0.03))
    sea = ~is_land(*around(lat, lon, km, deg))
    x, y = (sea * np.sin(np.radians(deg)) * km).sum(), (sea * np.cos(np.radians(deg)) * km).sum()
    faces = float(np.degrees(np.arctan2(x, y)) % 360)
    # ponto de partida na água, a uns 150 m da areia
    for start in (0.15, 0.2, 0.3, 0.45):
        a, o = around(lat, lon, start, faces)
        if not is_land(np.array([a]), np.array([o]))[0]:
            break
    steps = np.arange(0.06, 20.01, 0.06)
    fetch = []
    for d in range(0, 360, 10):
        clear = []
        for off in (-4, 0, 4):
            hit = is_land(*around(a, o, steps, d + off))
            # 60 m isolados são ruído do relevo, não terra
            hit = hit[:-1] & hit[1:]
            clear.append(steps[np.argmax(hit)] if hit.any() else 20)
        fetch.append(np.mean(clear))
    return round(faces), "".join(str(min(9, int(f / 20 * 9.99))) for f in fetch), a, o


meta = json.loads(META.read_text("utf8"))
raw = json.loads(cached("osm-praias.json", "https://overpass-api.de/api/interpreter?" + urllib.parse.urlencode({"data": QUERY})).read_text("utf8"))
osm = {x["type"][0] + str(x["id"]): x for x in raw["elements"]}
where = lambda x: (x.get("center", x)["lat"], x.get("center", x)["lon"])
metres = lambda a, b: np.hypot(a[0] - b[0], (a[1] - b[1]) * 0.782) * 111_200
sand = [where(x) for x in osm.values() if "sand" in x["tags"].get("surface", "")]

out = {k: [] for k in meta}
for s in json.loads((HERE / "aguas-balneares-2026.json").read_text("utf8")):
    spot = osm.get(s.get("osm"))
    lat, lon = where(spot) if spot else s["apa"]
    box = meta[s["ilha"]]
    assert box["w"] <= lon <= box["e"] and box["s"] <= lat <= box["n"], s
    _, open_, _, _ = exposure(lat, lon)
    assert open_.strip("0"), ("sem mar à frente", s)
    # virada para onde o mar é mais livre: numa baía, é a boca
    a, f = np.radians(np.arange(0, 360, 10)), np.array([int(c) for c in open_]) ** 2
    faces = round(float(np.degrees(np.arctan2((f * np.sin(a)).sum(), (f * np.cos(a)).sum())) % 360))
    pool = re.search(r"piscina|po[cç][ao]", s["nome"] + " " + (spot["tags"].get("name", "") if spot else ""), re.I)
    kind = "piscina" if pool else "areia" if any(metres((lat, lon), p) < 100 for p in sand) else "zona"
    slug = "-".join(re.findall(r"[a-z0-9]+", unicodedata.normalize("NFD", s["nome"].lower()).encode("ascii", "ignore").decode()))
    row = {"id": slug, "codigo": s["codigo"], "nome": s["nome"], "concelho": s["concelho"], "epoca": s["epoca"], "tipo": kind, "lat": round(lat, 5), "lon": round(lon, 5), "vira": faces, "aberto": open_}
    if s.get("aproximado"):
        row["aproximado"] = True
    assert slug not in {r["id"] for r in out[s["ilha"]]}, slug
    out[s["ilha"]].append(row)
for k, rows in out.items():
    rows.sort(key=lambda r: r["nome"])
    print("##", k, len(rows), "; ".join(f"{r['nome']} ({r['tipo']})" for r in rows))
(HERE.parent.parent / "apps/site/src/data/praias.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", "utf8", newline="\n")

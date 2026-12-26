"""Que píxeis de uma ilha são lagoa, e de que cor: contornos do OpenStreetMap (ODbL)."""
import json
import urllib.parse
import urllib.request

import numpy as np
from PIL import Image, ImageDraw

QUERY = '[out:json][timeout:90];(way[natural=water](36.8,-31.4,39.8,-24.9);relation[natural=water](36.8,-31.4,39.8,-24.9););out geom;'
# As duas do vulcão das Sete Cidades são conhecidas pela cor; as outras ficam no azul das lagoas de altitude.
GREEN, BLUE = (0.10, 0.36, 0.24), (0.05, 0.25, 0.36)
SMALL = 4_000  # metros quadrados; abaixo disto são tanques e charcos


def rings(element):
    if element["type"] == "way":
        return [([(p["lon"], p["lat"]) for p in element["geometry"]], True)]
    parts = {"outer": [], "inner": []}
    for m in element.get("members", []):
        if m.get("geometry") and m["role"] in parts:
            parts[m["role"]].append([(p["lon"], p["lat"]) for p in m["geometry"]])
    out = []
    for role, lines in parts.items():
        while lines:  # os contornos vêm aos bocados: junta-os ponta com ponta
            line = lines.pop()
            while line[0] != line[-1]:
                k = next((i for i, x in enumerate(lines) if line[-1] in (x[0], x[-1])), None)
                if k is None:
                    break
                nxt = lines.pop(k)
                line += (nxt if nxt[0] == line[-1] else nxt[::-1])[1:]
            out.append((line, role == "outer"))
    return out


def lakes(cache, box, width, height, metres):
    path = cache / "osm-lagoas.json"
    if not path.exists():
        req = urllib.request.Request("https://overpass-api.de/api/interpreter", data=urllib.parse.urlencode({"data": QUERY}).encode(), headers={"User-Agent": "generic-client/1.0"})
        with urllib.request.urlopen(req, timeout=100) as res:
            path.write_bytes(res.read())
    w, s, e, n = box
    mask, colour, names = np.zeros((height, width), bool), np.zeros((height, width, 3), np.float32), []
    for el in json.loads(path.read_text("utf8"))["elements"]:
        tags = el.get("tags", {})
        name = tags.get("name", "")
        if name == "Lagoa Seca" or not name.startswith("Lagoa") and (name or tags.get("water") not in (None, "lake", "pond")):
            continue  # portos, tanques e ribeiras
        if tags.get("intermittent") == "yes" or tags.get("salt") == "yes" or tags.get("tidal") == "yes" or tags.get("water") == "basin":
            continue
        img = Image.new("1", (width, height))
        draw = ImageDraw.Draw(img)
        for line, solid in sorted(rings(el), key=lambda r: not r[1]):
            pts = [((x - w) / (e - w) * width, (n - y) / (n - s) * height) for x, y in line]
            if len(pts) > 2 and any(0 < x < width and 0 < y < height for x, y in pts):
                draw.polygon(pts, fill=1 if solid else 0)
        part = np.asarray(img)
        if part.sum() * metres**2 < SMALL:
            continue
        mask |= part
        colour[part] = GREEN if "Verde" in tags.get("name", "") else BLUE
        names.append(f"{tags.get('name', 'sem nome')} {part.sum() * metres**2 / 1e4:.0f} ha")
    if names:
        print("lagoas:", ", ".join(sorted(names)))
    return mask, colour

"""Luzes da noite de cada ilha, para sobrepor às fotografias.

    python luzes.py

Onde há luz: NASA Black Marble 2016 (VIIRS, domínio público), com cerca de 500 m por píxel.
O desenho fino vem da fotografia: dentro das zonas iluminadas, acendem-se os píxeis claros das casas.
"""
import io
import json
import urllib.parse

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

from render import ISLANDS, META, OUT, cached, smooth

meta = json.loads(META.read_text("utf8"))
for island in ISLANDS:
    b = meta[island]
    W, H = 1280, round(1280 * b["height"] / b["width"])
    cols, rows = round((b["e"] - b["w"]) * 240), round((b["n"] - b["s"]) * 240)
    query = urllib.parse.urlencode({"SERVICE": "WMS", "REQUEST": "GetMap", "VERSION": "1.1.1", "LAYERS": "VIIRS_Black_Marble", "STYLES": "",
        "SRS": "EPSG:4326", "BBOX": f"{b['w']},{b['s']},{b['e']},{b['n']}", "WIDTH": cols, "HEIGHT": rows, "FORMAT": "image/png", "TIME": "2016-01-01"})
    raw = cached(f"{island}-luzes.png", f"https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?{query}").read_bytes()
    lum = np.asarray(Image.open(io.BytesIO(raw)).convert("RGB"), dtype=np.float32).mean(axis=2) / 255
    lum = smooth(0.09, 0.8, lum)
    glow = np.asarray(Image.fromarray(lum).resize((W, H), Image.BICUBIC)).clip(0, 1)
    glow = ndi.gaussian_filter(glow, 5)

    photo = np.asarray(Image.open(OUT / f"{island}-detalhe.avif").convert("RGBA").resize((W, H), Image.LANCZOS), dtype=np.float32) / 255
    land = photo[..., 3]
    v = photo[..., 0] * 0.6 + photo[..., 1] * 0.4
    houses = smooth(0.05, 0.2, v - ndi.gaussian_filter(v, 14)) * smooth(0.42, 0.62, v) * ndi.minimum_filter(land, 3)
    points = houses * np.sqrt(glow) * smooth(0.02, 0.12, glow)
    light = points * 1.5 + ndi.gaussian_filter(points, 2.5) * 1.5 + ndi.gaussian_filter(points, 12) * 1.1 + glow ** 1.6 * 0.16 * land
    warm = np.dstack([light * 1.0, light * 0.70 + points * 0.25, light * 0.34 + points * 0.35])
    warm = np.clip(1 - np.exp(-warm * 1.5), 0, 1)
    alpha = warm.max(axis=2, keepdims=True)
    img = Image.fromarray((np.dstack([warm / np.maximum(alpha, 1e-3), alpha]) * 255).astype(np.uint8), "RGBA")
    img.save(OUT / f"{island}-noite.avif", quality=48, speed=4)
    print(island, f"{100 * (points > 0.05).mean():.2f}% aceso", (OUT / f"{island}-noite.avif").stat().st_size)

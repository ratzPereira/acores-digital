"""Fotografia aérea oficial de 2024 (Governo dos Açores, IDEiA), CC BY 4.0, pedida aos bocados e guardada em .cache.

Devolve cor (0 a 1) e onde há fotografia: fora da faixa voada o serviço responde transparente ou preto.
"""
import io
import time
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

CODES = {"santa-maria": "sma", "sao-miguel": "smg", "terceira": "ter", "graciosa": "gra", "sao-jorge": "sjo",
         "pico": "pic", "faial": "fai", "flores": "flo", "corvo": "cor"}
BLOCK = 2048


def _get(island: str, box, width: int, height: int, path: Path) -> Image.Image:
    if not path.exists():
        code = CODES[island]
        layers = f"ortofotomapa_2024_{code}"
        if island == "sao-miguel":
            layers += ",ortofotomapa_2021_fogo"  # em 2024 o Fogo estava com nuvens: há um voo de 2021 só para lá
        query = urllib.parse.urlencode({
            "service": "WMS", "version": "1.3.0", "request": "GetMap", "layers": layers, "styles": "," * layers.count(","), "crs": "CRS:84",
            "bbox": ",".join(f"{v:.7f}" for v in box), "width": width, "height": height, "format": "image/png", "transparent": "TRUE"})
        req = urllib.request.Request(f"https://ambiente.azores.gov.pt/qgisserver/{code}/orto2024/qgis_mapserv.fcgi?{query}",
                                     headers={"User-Agent": "render-islands/1.0"})
        with urllib.request.urlopen(req, timeout=120) as res:
            data = res.read()
            if "image/png" not in res.headers.get("Content-Type", ""):
                raise RuntimeError(f"{island}: a fotografia não veio ({data[:200]!r})")
        img = Image.open(io.BytesIO(data)).convert("RGBA")
        path.parent.mkdir(parents=True, exist_ok=True)
        img.save(path, lossless=False, quality=93, method=2)
        time.sleep(0.4)
    return Image.open(path).convert("RGBA")


def photo(cache: Path, island: str, box, width: int, height: int, name: str):
    w, s, e, n = box
    out = np.zeros((height, width, 4), dtype=np.uint8)
    for y in range(0, height, BLOCK):
        for x in range(0, width, BLOCK):
            bw, bh = min(BLOCK, width - x), min(BLOCK, height - y)
            part = (w + (e - w) * x / width, n - (n - s) * (y + bh) / height, w + (e - w) * (x + bw) / width, n - (n - s) * y / height)
            out[y:y + bh, x:x + bw] = np.asarray(_get(island, part, bw, bh, cache / "orto" / f"{island}-{name}-{x}-{y}.webp"))
    has = (out[..., 3] > 250) & (out[..., :3].max(axis=2) > 3) & (out[..., :3].min(axis=2) < 253)
    # só conta como falha o que é largo: um telhado branco ou uma sombra preta ficam
    gone = ndi.binary_opening(~has, iterations=3)
    return out[..., :3].astype(np.float32) / 255, ~gone

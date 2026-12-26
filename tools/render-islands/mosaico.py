"""O que se vê ao aproximar: quadrados finos da ilha inteira e um recorte muito fino de cada praia.

    python mosaico.py terceira       uma ou mais ilhas (depois de render.py)
    python mosaico.py --todas

Escreve em public/ilhas/<ilha>/ e o índice em src/data/mosaico.json.
"""
import json
import sys

import numpy as np
from scipy import ndimage as ndi

from ortofoto import CODES, photo
from render import CACHE, HERE, META, OUT
from revelar import at, develop, straight

DATA = META.parent
INDEX = DATA / "mosaico.json"
TILE, FINE = 1024, 3.0       # píxeis por quadrado e metros por píxel
CLOSE, ACROSS, DOWN = 0.8, 1700, 1500  # praias: metros por píxel e tamanho do recorte em metros
OVER = 1  # os quadrados sobrepõem-se um píxel, para não se verem as juntas


def cut(f, island, box, width, height, name):
    """Fotografia revelada de uma caixa qualquer dentro da ilha."""
    w, s, e, n = f["box"]
    H, W = f["land"].shape
    part = ((box[0] - w) / (e - w) * W, (n - box[3]) / (n - s) * H, (box[2] - w) / (e - w) * W, (n - box[1]) / (n - s) * H)
    part = (max(0, part[0]), max(0, part[1]), min(W, part[2]), min(H, part[3]))
    fields = {k: at(f[k], part, width, height) for k in f if k not in ("box", "metres", "exposure", "solid")}
    colour, has = photo(CACHE, island, box, width, height, name)
    colour = np.clip(colour + 0.5 * (colour - ndi.gaussian_filter(colour, (1.3, 1.3, 0))), 0, 1)
    # onde não há fotografia fica transparente e vê-se a camada de baixo, que já traz a água clara
    fields["land"], fields["sea"], fields["glow"] = np.clip(fields["land"], 0, 1), fields["sea"] * has, 0 * fields["glow"]
    return develop(colour, {**fields, "exposure": f["exposure"]}) * np.where(has | (fields["land"] < 0.01), 1, 0)[..., None]


def beaches(island):
    return json.loads((DATA / "praias.json").read_text("utf8"))[island]


def mosaic(island):
    raw = np.load(CACHE / f"{island}-campos.npz")
    f = {k: raw[k].astype(np.float32) if raw[k].dtype == np.float16 else raw[k] for k in raw.files}
    w, s, e, n = f["box"]
    H, W = f["land"].shape
    metres = float(f["metres"])
    width, height = round(W * metres / FINE), round(H * metres / FINE)
    folder = OUT / island
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("*.avif"):
        old.unlink()
    seen, size = [], 0
    if metres > FINE * 1.3:
        for y in range(0, height, TILE):
            for x in range(0, width, TILE):
                a, b, c, d = max(0, x - OVER), max(0, y - OVER), min(width, x + TILE + OVER), min(height, y + TILE + OVER)
                here = f["solid"][int(b * H / height):int(np.ceil(d * H / height)), int(a * W / width):int(np.ceil(c * W / width))]
                if not here.any():
                    continue
                box = (w + (e - w) * a / width, n - (n - s) * d / height, w + (e - w) * c / width, n - (n - s) * b / height)
                img = straight(cut(f, island, box, c - a, d - b, f"fino-{x // TILE}-{y // TILE}"))
                path = folder / f"{x // TILE}-{y // TILE}.avif"
                img.save(path, quality=50, speed=5)
                size += path.stat().st_size
                seen.append([x // TILE, y // TILE])
    tiles = size
    for b in beaches(island):
        lat = np.radians(b["lat"])
        dx, dy = ACROSS / 2 / (111_320 * np.cos(lat)), DOWN / 2 / 111_320
        box = (max(w, b["lon"] - dx), max(s, b["lat"] - dy), min(e, b["lon"] + dx), min(n, b["lat"] + dy))
        pw, ph = round(ACROSS / CLOSE * (box[2] - box[0]) / (2 * dx)), round(DOWN / CLOSE * (box[3] - box[1]) / (2 * dy))
        rgba = cut(f, island, box, pw, ph, f"praia-{b['id']}")
        # a margem desfaz-se na camada de baixo
        yy, xx = np.mgrid[0:ph, 0:pw]
        edge = np.minimum(np.minimum(xx, pw - 1 - xx), np.minimum(yy, ph - 1 - yy)) / 110
        fade = np.clip(edge, 0, 1)
        fade = (fade * fade * (3 - 2 * fade)).astype(np.float32)
        path = folder / f"praia-{b['id']}.avif"
        straight(rgba * fade[..., None]).save(path, quality=50, speed=5)
        size += path.stat().st_size
    print(f"{island}: {len(seen)} quadrados, {tiles / 1e6:.1f} MB; praias {(size - tiles) / 1e6:.1f} MB", flush=True)
    part = {"width": width, "height": height, "tiles": seen}
    (CACHE / f"{island}-mosaico.json").write_text(json.dumps(part))


if __name__ == "__main__":
    names = list(CODES) if "--todas" in sys.argv else sys.argv[1:]
    for name in names:
        mosaic(name)
    parts = {x: json.loads((CACHE / f"{x}-mosaico.json").read_text()) for x in CODES if (CACHE / f"{x}-mosaico.json").exists()}
    INDEX.write_text(json.dumps(parts, separators=(",", ":")) + "\n", "utf8", newline="\n")

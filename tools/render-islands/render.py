"""Gera as imagens das ilhas vistas de cima, com fundo transparente.

    python render.py terceira        uma ou mais ilhas
    python render.py --todas

Relevo: Copernicus DEM GLO-30. Cor: ortofotomapas de 2024, Governo dos Açores (CC BY 4.0).
"""
import json
import sys
import urllib.request
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from rasterio.merge import merge
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject
from scipy import ndimage as ndi

from lagoas import lakes
from ortofoto import photo
from revelar import develop, straight

HERE = Path(__file__).parent
CACHE = HERE / ".cache"
OUT = HERE.parent.parent / "apps/site/public/ilhas"
META = HERE.parent.parent / "apps/site/src/data/ilhas.json"
FIELD_PAD, FIELD_REACH = 0.22, 0.20  # em larguras da imagem; iguais em cena.ts
WIDTHS = (320, 640, 1280)
WORK = 4096        # largura de trabalho máxima, que é também a da imagem de detalhe
PIXELS = 7_000_000  # total de píxeis por ilha
FINEST = 5.0       # metros por píxel; o que é mais fino vai em mosaico.py
MARGIN = 0.05  # espaço para a orla de água

# caixa (oeste, sul, este, norte) e quadrículas do relevo
ISLANDS = {
    "santa-maria": ((-25.20, 36.91, -25.00, 37.03), ["N36_W026", "N37_W026"]),
    "sao-miguel": ((-25.87, 37.69, -25.12, 37.92), ["N37_W026"]),
    "terceira": ((-27.39, 38.63, -27.03, 38.81), ["N38_W028"]),
    "graciosa": ((-28.08, 38.99, -27.93, 39.11), ["N38_W029", "N38_W028", "N39_W029", "N39_W028"]),
    "sao-jorge": ((-28.33, 38.52, -27.74, 38.77), ["N38_W029", "N38_W028"]),
    "pico": ((-28.56, 38.37, -28.02, 38.57), ["N38_W029"]),
    "faial": ((-28.85, 38.50, -28.59, 38.66), ["N38_W029"]),
    "flores": ((-31.29, 39.36, -31.11, 39.53), ["N39_W032"]),
    "corvo": ((-31.14, 39.66, -31.07, 39.74), ["N39_W032"]),
}


def cached(name: str, url: str) -> Path:
    path = CACHE / name
    if not path.exists():
        CACHE.mkdir(exist_ok=True)
        req = urllib.request.Request(url, headers={"User-Agent": "AcoresDigital-render/1.0"})
        with urllib.request.urlopen(req, timeout=100) as res:
            data = res.read()
        path.write_bytes(data)
    return path


def smooth(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def cast_shadow(z, metres, azimuth, altitude, reach_m):
    """Sombra projetada: 0 à sombra, 1 ao sol."""
    dy, dx = -np.cos(np.radians(azimuth)), np.sin(np.radians(azimuth))
    step = max(1, round(60 / metres))
    lit = np.full(z.shape, 1e3, dtype=np.float32)
    for k in range(step, int(reach_m / metres), step):
        # altura do terreno a k píxeis na direção da luz
        towards = ndi.shift(z, (-dy * k, -dx * k), order=1, mode="nearest", prefilter=False)
        lit = np.minimum(lit, z + k * metres * np.tan(np.radians(altitude)) - towards)
    return ndi.gaussian_filter(smooth(-30, 10, lit), 1.5)


def render(island: str) -> None:
    (w, s, e, n), tiles = ISLANDS[island]
    mx, my = (e - w) * MARGIN, (n - s) * MARGIN
    w, e, s, n = w - mx, e + mx, s - my, n + my
    lat = np.radians((s + n) / 2)
    ratio = (e - w) * np.cos(lat) / (n - s)
    width = round(min(WORK, (PIXELS * ratio) ** 0.5, (e - w) * 111_320 * np.cos(lat) / FINEST))
    height = round(width * (n - s) / ((e - w) * np.cos(lat)))
    metres = (e - w) * 111_320 * np.cos(lat) / width

    paths = []
    for t in tiles:
        a, b = t.split("_")
        name = f"Copernicus_DSM_COG_10_{a}_00_{b}_00_DEM"
        paths.append(cached(f"{name}.tif", f"https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif"))
    src = [rasterio.open(p) for p in paths]
    dem, tf = merge(src, bounds=(w, s, e, n))
    z = np.zeros((height, width), dtype=np.float32)
    reproject(dem[0], z, src_transform=tf, src_crs=src[0].crs, dst_transform=from_bounds(w, s, e, n, width, height),
              dst_crs=src[0].crs, resampling=Resampling.cubic_spline)

    # pedida ao dobro e reduzida: o serviço não suaviza quando encolhe
    colour, has = photo(CACHE, island, (w, s, e, n), width * 2, height * 2, "base")
    half = lambda x: x.reshape(height, 2, width, 2, -1).mean(axis=(1, 3))  # noqa: E731
    has = half(has.astype(np.float32))[..., 0]
    colour = half(colour**2.2) ** (1 / 2.2)

    # Recorte: no Copernicus o mar está a zero. Ficam a ilha e os ilhéus com mais de 2 hectares.
    labels, count = ndi.label(z > 0.6)
    sizes = ndi.sum_labels(np.ones_like(z), labels, np.arange(count + 1))
    keep = sizes * metres**2 > 20_000
    keep[0] = False
    # Terra cortada pela margem é de uma ilha vizinha (o Pico aparece na caixa de São Jorge).
    edge = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    keep[edge[edge != np.argmax(np.where(np.arange(count + 1) == 0, 0, sizes))]] = False
    land = ndi.binary_fill_holes(keep[labels])
    land_a = np.clip(ndi.gaussian_filter(land.astype(np.float32), 1.6) * 2 - 0.5, 0, 1)
    z = ndi.gaussian_filter(np.where(land, z, 0), 28 / metres / 2)

    missing = land & (has < 0.5)
    print(f"{island}: terra sem fotografia {missing.sum() * metres**2 / 1e4:.1f} ha")
    if missing.any():  # ilhéus fora do voo: a cor da terra fotografada mais próxima
        k = ndi.distance_transform_edt(~(land & (has > 0.99)), return_distances=False, return_indices=True)
        colour = np.where(missing[..., None], colour[k[0], k[1]], colour)

    # Luz principal de noroeste, luz fraca de céu e sombra projetada.
    gy, gx = np.gradient(z * 2.7, metres)
    norm = np.sqrt(gx**2 + gy**2 + 1)

    def light(azimuth, altitude):
        a, h = np.radians(azimuth), np.radians(altitude)
        lx, ly, lz = np.sin(a) * np.cos(h), -np.cos(a) * np.cos(h), np.sin(h)
        return np.clip((-gx * lx - gy * ly + lz) / norm, 0, 1)

    sun = light(315, 42) / np.sin(np.radians(42))
    sky = 0.6 * light(270, 60) + 0.4 * light(20, 60)
    shadow = cast_shadow(z * 1.9, metres, 315, 30, 3500)
    hollow = z - ndi.gaussian_filter(z, 450 / metres)
    hollow = 1 + 0.16 * np.tanh(hollow / 45)
    shade = (0.26 * sky + 0.80 * sun * (0.42 + 0.58 * shadow)) * hollow

    # A fotografia já traz a sua luz: o relevo só a reforça.
    fields = {"shade": 1 + 0.75 * (shade / np.median(shade[land]) - 1), "shadow": shadow, "land": land_a}
    bright = (colour[land] ** 2.2).mean(axis=1)
    exposure = min(0.125 / np.median(bright), 0.62 / np.percentile(bright, 98))

    # Lagoas: na fotografia são quase pretas. Fundo escuro no meio, margem clara, e o céu a refletir de um lado.
    lake, tint = lakes(CACHE, (w, s, e, n), width, height, metres)
    lake &= land
    if lake.any():
        depth = 1 - np.exp(-ndi.distance_transform_edt(lake) * metres / 55)
        near, k = ndi.distance_transform_edt(~lake, return_indices=True)
        tint = np.where((near < 6)[..., None], tint[k[0], k[1]], tint)
        gleam = ndi.gaussian_filter(shadow, 90 / metres)[..., None]
        surface = tint * (1.75 - 0.85 * depth[..., None]) * (0.72 + 0.38 * gleam) + np.array([0.03, 0.05, 0.06]) * gleam
        fields["lake"] = np.clip(ndi.gaussian_filter(lake.astype(np.float32), 1.1) * 2 - 0.5, 0, 1)
        for c in range(3):
            fields[f"lake{c}"] = surface[..., c]

    # Orla: mar fotografado junto à costa, a desfazer-se antes de acabar a faixa voada; depois, água clara.
    off = ndi.distance_transform_edt(~land) * metres
    inside = ndi.distance_transform_edt(has > 0.99) * metres
    reach = max(110, 5 * metres)
    fields["sea"] = (1 - smooth(0.25 * reach, reach, off)) * smooth(0, 45, inside)
    out = off / metres * (1280 / width)
    fields["glow"] = 0.30 * np.exp(-out / 11) * (1 - smooth(20, 34, out))
    np.savez_compressed(CACHE / f"{island}-campos.npz", exposure=exposure, metres=metres, box=(w, s, e, n), solid=land,
                        **{k: v.astype(np.float16) for k, v in fields.items()})
    rgba = develop(colour, {**fields, "exposure": exposure})

    OUT.mkdir(parents=True, exist_ok=True)
    sizes_out = {}
    for target in WIDTHS:
        h = round(height * target / width)
        # reduzir com alfa pré-multiplicado, para não criar contornos escuros
        small = np.dstack([np.asarray(Image.fromarray(rgba[..., c].astype(np.float32)).resize((target, h), Image.LANCZOS)) for c in range(4)])
        img = straight(small)
        img.save(OUT / f"{island}-{target}.avif", quality=62, speed=2)
        img.save(OUT / f"{island}-{target}.webp", quality=80, method=6)
        sizes_out[target] = {x: (OUT / f"{island}-{target}.{x}").stat().st_size for x in ("avif", "webp")}

    # Detalhe: só se descarrega ao aproximar.
    straight(rgba).save(OUT / f"{island}-detalhe.avif", quality=52, speed=4)
    sizes_out["detalhe"] = (OUT / f"{island}-detalhe.avif").stat().st_size

    # Distância à costa, para a ondulação: 255 em terra, 0 a FIELD_REACH da costa.
    k = 256
    small = np.asarray(Image.fromarray(land.astype(np.float32)).resize((k, round(height * k / width)), Image.BOX)) > 0.5
    padded = np.pad(small, round(k * FIELD_PAD))
    dist = ndi.gaussian_filter(ndi.distance_transform_edt(~padded), 1.2) / k
    field = (255 * (1 - np.clip(dist / FIELD_REACH, 0, 1))).astype(np.uint8)
    Image.fromarray(field).convert("RGB").save(OUT / f"{island}-costa.webp", quality=85, method=6)

    META.parent.mkdir(exist_ok=True)
    part = CACHE / f"{island}.json"
    part.write_text(json.dumps( {"w": round(w, 5), "s": round(s, 5), "e": round(e, 5), "n": round(n, 5), "width": width, "height": height}))
    print(island, f"{width}x{height}", f"{metres:.1f} m/px", f"{land.sum() * metres**2 / 1e6:.0f} km2", f"max {z.max():.0f} m", json.dumps(sizes_out))


if __name__ == "__main__":
    names = list(ISLANDS) if "--todas" in sys.argv else sys.argv[1:]
    if not names or any(x not in ISLANDS for x in names):
        sys.exit(f"ilhas: {', '.join(ISLANDS)}")
    for name in names:
        render(name)
    # Junta as coordenadas de todas as ilhas já geradas, para se poderem correr várias em paralelo.
    parts = {x: json.loads((CACHE / f"{x}.json").read_text()) for x in ISLANDS if (CACHE / f"{x}.json").exists()}
    META.write_text(json.dumps(parts, separators=(",", ":")) + "\n", "utf8", newline="\n")

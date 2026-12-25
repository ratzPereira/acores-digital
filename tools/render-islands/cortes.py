"""Cristas de cada ilha vistas de oeste (norte à esquerda), para o corte animado do site.

    python cortes.py

Seis fatias do relevo, da mais distante para a mais próxima, em metros. Precisa da cache do render.py.
"""
import json

import numpy as np
import rasterio
from rasterio.merge import merge
from scipy import ndimage as ndi

from render import CACHE, HERE, ISLANDS

SLICES, SAMPLES = 6, 96
out = {}
for island, ((w, s, e, n), tiles) in ISLANDS.items():
    src = [rasterio.open(CACHE / f"Copernicus_DSM_COG_10_{a}_00_{b}_00_DEM.tif") for a, b in (t.split("_") for t in tiles)]
    z = merge(src, bounds=(w, s, e, n))[0][0]
    labels, count = ndi.label(z > 0.6)
    land = labels == 1 + np.argmax(ndi.sum_labels(np.ones_like(z), labels, np.arange(1, count + 1)))
    z = ndi.gaussian_filter(np.where(land, z, 0), 1)
    rows, cols = np.flatnonzero(land.any(axis=1)), np.flatnonzero(land.any(axis=0))
    z = z[rows[0]:rows[-1] + 1, cols[0]:cols[-1] + 1]
    # de leste (longe) para oeste (perto)
    layers = [[round(float(b.max())) for b in np.array_split(slab.max(axis=1), SAMPLES)] for slab in np.array_split(z, SLICES, axis=1)[::-1]]
    out[island] = {"alto": max(map(max, layers)), "fatias": layers}
    print(island, out[island]["alto"], "m")
(HERE.parent.parent / "apps/site/src/data/cortes.json").write_text(json.dumps(out, separators=(",", ":")) + "\n", "utf8", newline="\n")

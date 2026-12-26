"""Os percursos pedestres homologados: nome, traçado e perfil de altitude.

    python trilhos.py

Nome, código e página oficial: trilhos-oficiais.json, transcrito de trails.visitazores.com (Turismo dos Açores).
Traçado, distância, duração e graus: serviço WFS da Direção Regional do Turismo, "acesso e uso sem condições".
O WFS não publica a camada do Pico: aí só há pontos de início, e a distância e a duração vêm da ficha oficial.
Altitude: Copernicus DEM GLO-30, com 30 m por píxel.
"""
import json
import re
import unicodedata
import urllib.parse

import numpy as np
import rasterio

from render import CACHE, HERE, META, cached

WFS = "https://visualizador-idea.ambiente.azores.gov.pt/postgresql/externos/public/percursospedestres_azo/cgi-bin/qgis_mapserv.fcgi?"
LINES = {"santa-maria": "Percursos_Pedestres_Ilha_de_Santa_Maria", "sao-miguel": "pp_smi", "terceira": "Percursos_Pedestres_Ilha_Terceira", "graciosa": "Percursos_Pedestres_Ilha_Graciosa",
         "sao-jorge": "Percursos_Pedestres_Ilha_de_São_Jorge", "faial": "pp_fai", "flores": "Percursos_Pedestres_Ilha_das_Flores", "corvo": "pp_cor"}
STARTS = {"santa-maria": "pi_sma", "sao-miguel": "pi_smi", "terceira": "pi_ter", "graciosa": "pi_gra", "sao-jorge": "pi_sjo", "pico": "pi_pic", "faial": "pi_fai", "flores": "pi_flo", "corvo": "PI_cor"}
# o mesmo trilho com códigos diferentes nas duas fontes oficiais; vale o da ficha
ALIAS = {"PRC04FLO": "PR04FLO"}
START_ALIAS = {"PRC07SMI": "PR07SMI", **ALIAS}
FORMS = {"CIR": "circular", "LIN": "linear"}
GRADES = {"FAC": "fácil", "MED": "moderado", "DIF": "difícil", None: None}
EFFORT = {"PLA": 1, "OND": 2, "ACI": 3}
RISK = {"FAM": 1, "PED": 2, "MON": 3}
SPAN = 10_000  # largura do desenho, em unidades

grids = {}
for path in CACHE.glob("Copernicus_DSM_COG_10_*.tif"):
    with rasterio.open(path) as src:
        grids[(int(np.floor(src.bounds.bottom + 0.01)), int(np.floor(src.bounds.left + 0.01)))] = (src.read(1), src.transform)


def layer(name):
    url = WFS + urllib.parse.urlencode(dict(service="WFS", version="1.0.0", request="GetFeature", typename=name, outputFormat="GeoJSON"))
    return json.loads(cached(f"trilhos-{name}.geojson", url).read_text("utf8"))["features"]


def altitude(lonlat):
    out = np.zeros(len(lonlat))
    for i, (lon, lat) in enumerate(lonlat):
        z, tf = grids[(int(np.floor(lat)), int(np.floor(lon)))]
        c, r = ~tf * (lon, lat)
        out[i] = z[min(int(r), z.shape[0] - 1), min(int(c), z.shape[1] - 1)]
    return np.maximum(out, 0)


def metres(p):
    p = np.asarray(p, float)
    return np.column_stack([(p[:, 0]) * 111_320 * np.cos(np.radians(p[:, 1].mean())), p[:, 1] * 111_200])


def length(p):
    return float(np.hypot(*np.diff(metres(p), axis=0).T).sum())


def simplify(p, tolerance):
    """Ramer-Douglas-Peucker."""
    m, keep, stack = metres(p), np.zeros(len(p), bool), [(0, len(p) - 1)]
    keep[[0, -1]] = True
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        d, rel = m[b] - m[a], m[a + 1:b] - m[a]
        size = np.hypot(*d)
        far = np.abs(d[0] * rel[:, 1] - d[1] * rel[:, 0]) / size if size > 1 else np.hypot(*rel.T)
        k = int(far.argmax())
        if far[k] > tolerance:
            keep[a + 1 + k] = True
            stack += [(a, a + 1 + k), (a + 1 + k, b)]
    return [q for q, ok in zip(p, keep) if ok]


def number(text):
    n = float(str(text).replace(",", "."))
    return round(n / 1000 if n > 300 else n, 1)


def minutes(text):
    m = re.match(r"\s*(\d+)\s*h\s*(\d+)?", text or "", re.I)
    return int(m[1]) * 60 + int(m[2] or 0) if m else None


meta = json.loads(META.read_text("utf8"))
public = HERE.parent.parent / "apps/site/public/trilhos"
public.mkdir(exist_ok=True)
out = {}
for island, box in meta.items():
    w, h = box["e"] - box["w"], box["n"] - box["s"]
    high = SPAN * box["height"] / box["width"]
    lines = layer(LINES[island]) if island in LINES else []
    starts = {}
    for f in layer(STARTS[island]):
        starts.setdefault(f["properties"]["codigo"], []).append(f["geometry"]["coordinates"][:2])
    rows, drawn = [], {}
    for t in (x for x in json.loads((HERE / "trilhos-oficiais.json").read_text("utf8")) if x["ilha"] == island):
        code, great = t["codigo"], t["codigo"].startswith("GR")
        mine = [f for f in lines if f["properties"]["codigo"] == ALIAS.get(code, code)]
        stages = []
        if great and len(mine) > 1:
            # a "etapa 0" é a soma das outras, partida aos bocados
            order = lambda f: int(re.search(r"\d", f["properties"]["etapa"])[0])
            whole, stages = [f for f in mine if order(f) == 0], sorted((f for f in mine if order(f)), key=order)
            p = {**whole[0]["properties"], "duracao": None}
        elif mine:
            # as alternativas curtas ficam de fora: vale o percurso principal
            stages = [max(mine, key=lambda f: number(f["properties"]["distancia"]))]
            p = stages[0]["properties"]
        else:
            p = {}
        assert p or "km" in t, ("sem dados", code)
        assert p.get("situacao", "ABE") == "ABE", ("situação nova", code, p["situacao"])
        segments = [[tuple(c[:2]) for c in s] for f in stages for s in f["geometry"]["coordinates"] if len(s) > 1]
        first = starts.get(START_ALIAS.get(code, code), [])
        # nos lineares há um início em cada ponta: vale o mais perto do princípio da linha
        where = min(first, key=lambda q: np.hypot(q[0] - segments[0][0][0], q[1] - segments[0][0][1])) if segments and first else first[0] if first else segments[0][0]
        assert box["w"] <= where[0] <= box["e"] and box["s"] <= where[1] <= box["n"], ("fora da ilha", code)
        row = {"id": code.lower(), "codigo": code, "nome": t["nome"], "km": number(p["distancia"]) if p else t["km"], "minutos": minutes(p.get("duracao")) if p else t["minutos"],
               "forma": FORMS[p["forma"]] if p else t["forma"], "grau": GRADES[p["avaliacao_global"]] if p else t["grau"], "esforco": EFFORT[p["grau_de_dificuldade"]] if p else None,
               "risco": RISK[p["grau_de_perigosidade"]] if p else None, "etapas": len(stages) if len(stages) > 1 else None, "lat": round(where[1], 5), "lon": round(where[0], 5), "url": t["url"]}
        if segments:
            # nas Grandes Rotas as etapas repetem um pouco os acessos
            real = sum(length(s) for s in segments) / 1000
            assert abs(real - row["km"]) < max(0.4, row["km"] * 0.1), ("o traçado não bate com a distância oficial", code, real, row["km"])
            path = ""
            for s in segments:
                q = [(round((lon - box["w"]) / w * SPAN), round((box["n"] - lat) / h * high)) for lon, lat in simplify(s, 5)]
                path += f"M{q[0][0]} {q[0][1]}l" + " ".join(f"{b[0] - a[0]} {b[1] - a[1]}" for a, b in zip(q, q[1:]) if a != b)
            line = [c for s in segments for c in s]
            run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(metres(line), axis=0).T))])
            at = np.linspace(0, run[-1], 72)
            z = altitude(np.column_stack([np.interp(at, run, [c[i] for c in line]) for i in (0, 1)]))
            z = np.convolve(np.pad(z, 1, "edge"), [0.25, 0.5, 0.25], "valid")
            lon, lat = [c[0] for c in line], [c[1] for c in line]
            row |= {"baixo": round(float(z.min()), -1), "alto": round(float(z.max()), -1), "caixa": [round(v, 5) for v in (min(lon), min(lat), max(lon), max(lat))]}
            drawn[row["id"]] = {"d": path, "perfil": [int(v) for v in np.round(z)]}
        rows.append({k: int(v) if isinstance(v, float) and k in ("baixo", "alto") else v for k, v in row.items() if v is not None})
    rows.sort(key=lambda r: (r["codigo"].startswith("GR"), unicodedata.normalize("NFD", r["nome"]).encode("ascii", "ignore")))
    assert len({r["id"] for r in rows}) == len(rows)
    out[island] = rows
    (public / f"{island}.json").write_text(json.dumps({"alto": round(high), "trilhos": drawn}, separators=(",", ":")) + "\n", "utf8", newline="\n")
    print(island, len(rows), "com traçado:", len(drawn), (public / f"{island}.json").stat().st_size // 1024, "KB")
(HERE.parent.parent / "apps/site/src/data/trilhos.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", "utf8", newline="\n")

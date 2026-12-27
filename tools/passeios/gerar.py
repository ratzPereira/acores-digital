"""Miradouros e parques de merendas -> apps/site/src/data/passeios.json

Uso: tools/render-islands/.venv/Scripts/python.exe -X utf8 tools/passeios/gerar.py osm.json
osm.json: Overpass, tourism=viewpoint|picnic_site e nomes "Reserva Florestal de Recreio", caixa 36.8,-31.4,39.9,-24.9

Só entra o que está em duas fontes: a localização é do OpenStreetMap; o nome e a ilha estão também no catálogo do Governo
(viewpoints.azores.gov.pt), nos Recursos Florestais (drrf.azores.gov.pt) ou na fonte escrita ao lado. A altitude é do Copernicus DEM.
Lido a 2026-12-27; ver docs/confirmacoes.md.
"""
import glob, json, math, sys, unicodedata, re
from pathlib import Path
import rasterio

ROOT = Path(__file__).resolve().parents[2]
DEM = [rasterio.open(f) for f in glob.glob(str(ROOT / "tools/render-islands/.cache/Copernicus*.tif"))]
BOX = {"santa-maria": (36.9, 37.05, -25.3, -24.9), "sao-miguel": (37.65, 37.95, -25.95, -25.1), "terceira": (38.6, 38.85, -27.45, -27.0),
       "graciosa": (38.95, 39.15, -28.15, -27.9), "faial": (38.48, 38.68, -28.9, -28.58), "pico": (38.36, 38.62, -28.56, -28.0),
       "sao-jorge": (38.5, 38.8, -28.4, -27.7), "flores": (39.3, 39.6, -31.3, -31.1), "corvo": (39.65, 39.75, -31.15, -31.05)}

def island(lat, lon):
    for i, (a, b, c, d) in BOX.items():
        if a <= lat <= b and c <= lon <= d:
            middle = 38.51 + (-28.02 - lon) * 0.39  # a meio do canal entre o Pico e São Jorge
            if (i == "pico" and lat > middle) or (i == "sao-jorge" and lat <= middle): continue
            return i

def altitude(lat, lon):
    for d in DEM:
        if d.bounds.left <= lon < d.bounds.right and d.bounds.bottom < lat <= d.bounds.top:
            r, c = d.index(lon, lat)
            w = sorted(d.read(1, window=((r - 1, r + 2), (c - 1, c + 2))).ravel())
            return float(w[len(w) // 2])
    raise SystemExit(f"sem relevo em {lat},{lon}")

# nome, elemento do OSM; sem comentário: também no catálogo do Governo
VIEWS = {
    "santa-maria": [("Pico Alto", "n1865575688"), ("Miradouro das Fontinhas", "n11863113867"), ("Miradouro da Pedra Rija", "n3765563770"), ("Miradouro da Macela", "n1481398470")],
    "sao-miguel": [("Miradouro da Serra da Barrosa", "n5823252141"), ("Miradouro da Boca do Inferno", "n1793812552"),  # guias de São Miguel
                   ("Miradouro do Salto do Cavalo", "n4695622407"), ("Miradouro da Lagoa do Fogo", "n763260035"), ("Miradouro da Tronqueira", "n598937702"),
                   ("Miradouro da Bela Vista", "n763242612"), ("Miradouro da Vista do Rei", "n292977203"), ("Miradouro do Pico do Ferro", "n380619165"),
                   ("Miradouro do Cerrado das Freiras", "n598966427"), ("Miradouro da Lagoa de Santiago", "n598966426"), ("Miradouro do Pico Longo", "n5250287994"),
                   ("Miradouro das Pedras do Galego", "n5540397821"), ("Miradouro do Pôr do Sol", "n4509122290"), ("Miradouro da Ponta da Madrugada", "n5345331730"),
                   ("Miradouro de Santa Iria", "n293144712"), ("Miradouro do Escalvado", "n1963407194")],
    "terceira": [("Serra de Santa Bárbara", "n512538557"),  # exploreterceiraisland.com, Wikipédia (1021 m)
                 ("Serra do Cume", "n6946686336"),  # flyedelweiss.com, azoresgetaways.com (545 m)
                 ("Miradouro do Raminho", "n1948954220"), ("Miradouro dos Moinhos", "n6565239425")],
    "graciosa": [("Miradouro da Ponta da Barca", "Miradouro Ponta da Barca")],  # azoresgetaways.com, byacores.com
    "sao-jorge": [("Pico da Esperança", "n6255638174"),  # Geoparque e visitportugal (1053 m)
                  ("Miradouro da Fajã dos Cubres", "n1836630876"),  # parquesnaturais.azores.gov.pt
                  ("Miradouro das Velas", "n1836614772"), ("Miradouro da Rua de Baixo", "n6805350288"), ("Miradouro do Canavial", "n2485776396")],
    "pico": [("Miradouro Corre Água", "n1427546785"), ("Miradouro da Terra Alta", "n4440871662"), ("Miradouro do Arrife", "n3078094372"), ("Miradouro de São Miguel Arcanjo", "n3266933915")],
    "faial": [("Cabeço Gordo", "n5026116307"),  # miradouro e altitude em guias do Faial
              ("Miradouro da Caldeira", "n1123717809"),  # azoresgetaways.com
              ("Miradouro do Piolho", "n3166452017"), ("Miradouro da Ribeira Funda", "n3492878784"), ("Miradouro da Ribeira das Cabras", "n3407714946"),
              ("Miradouro do Mirante", "n3482560046"), ("Miradouro de Nossa Senhora da Conceição", "n4846660726"), ("Miradouro do Monte da Guia", "n3492878785")],
    "flores": [("Miradouro das Lagoas", "n2802450764"),  # folheto do trilho PR03 FLO
               ("Miradouro da Pedrinha", "n2988584479"), ("Miradouro Craveiro Lopes", "n2147966430"), ("Miradouro do Pico da Casinha", "n2989659214"),
               ("Miradouro da Rocha dos Bordões", "n3755855270"), ("Miradouro de Ponta Delgada", "n5105973525"), ("Miradouro do Portal", "n2985252497"),
               ("Miradouro da Fajã do Conde", "n5108353521"), ("Miradouro da Fajãzinha", "n5034733112")],
    "corvo": [("Miradouro do Caldeirão", "n3559445879"), ("Miradouro da Cara do Índio", "n3616544259"), ("Miradouro do Sítio do Portão", "n3616544577")],  # cm-corvo.pt
}
WC, PLAY, BBQ, WATER, ROOF, DEER = "wc", "infantil", "grelhadores", "agua", "cobertos", "gamos"
# horas: de, até, dias de semana, fim de semana e feriados; None = encerrado, "?" = a fonte não diz
PDL = [["10-01", "03-31", "08:00-16:00", "09:00-17:00"], ["04-01", "09-30", "08:00-19:00", "09:00-20:00"]]
NE = [["05-01", "09-30", "08:00-23:00", "09:00-23:00"], ["10-01", "04-30", "08:00-21:30", "09:00-21:30"]]
ALWAYS = "sempre"
# As reservas florestais de recreio (drrf.azores.gov.pt). Fajã do Rodrigo está encerrada e o Viveiro das Furnas não tem merendas: ficam de fora.
PARKS = {
    "santa-maria": [("Valverde", "r10039060", [WC, PLAY], [["06-01", "10-31", "09:00-21:00", "09:00-21:00"], ["11-01", "05-31", "09:00-19:00", "09:00-19:00"]]),
                    ("Fontinhas", "r10039061", [WC, PLAY], [["06-01", "09-30", "09:00-19:00", "09:00-19:00"], ["10-01", "05-31", None, None]]),
                    ("Merendário da Macela", "n1481398470", [BBQ, WC], None)],
    "sao-miguel": [("Pinhal da Paz", "r10039852", [WC, PLAY], [["10-01", "03-31", "08:00-16:00", "10:00-17:00"], PDL[1]]),
                   ("Água Retorta", "r10039851", [WC, PLAY], NE), ("Cancela do Cinzeiro", "r10039850", [WC, PLAY], NE), ("Cerrado dos Bezerros", "r10039849", [WC, PLAY, DEER], PDL),
                   ("Chã da Macela", "r7916795", [WC, PLAY], PDL), ("Viveiro do Nordeste", "r10039846", [WC, PLAY, DEER], NE),
                   ("Merendário do Linho", "w1321579070", [BBQ, PLAY, WATER, ROOF], None), ("Merendário do Charquinho das Moças", "w993685941", [BBQ, WC, WATER, ROOF], None),
                   ("Merendário da Ponte Nova", "w487662603", [BBQ, WATER], None), ("Merendário das Feteiras", "n5709439523", [BBQ, WATER, ROOF], None),
                   ("Ponta da Madrugada", "n1377243462", [BBQ, WC, WATER, ROOF], None), ("Salto da Farinha", "n5117725100", [BBQ, WC, WATER, ROOF], None),
                   ("Despe-te que Suas", "n1377241172", [BBQ, WC, WATER, ROOF], None), ("Mare Nostrum", "w990201251", [BBQ, WC, WATER, ROOF], None)],
    "terceira": [("Lagoa das Patas", "r10038580", [WC], ALWAYS), ("Mata da Serreta", "r10038579", [WC, PLAY], ALWAYS),
                 ("Monte Brasil", "r10038578", [WC, PLAY, DEER], "militar"), ("Viveiro da Falca", "r10038577", [WC, PLAY], ALWAYS)],
    "graciosa": [("Caldeira", "r10038496", [WC, PLAY, DEER], ALWAYS)],
    "sao-jorge": [("Sete Fontes", "r10039000", [WC, PLAY, DEER], ALWAYS), ("Silveira", "r10038999", [WC, PLAY, DEER], ALWAYS), ("Macelas", "r10039001", [PLAY], ALWAYS)],
    "pico": [("Mistério de São João", "r10020011", [WC, PLAY, DEER], ALWAYS), ("Prainha", "r19651569", [WC, PLAY, DEER, BBQ], ALWAYS), ("Santa Luzia", "r10038452", [WC, PLAY, DEER], ALWAYS),
             ("Quinta das Rosas", "r10038453", [WC, PLAY, BBQ, ROOF], [["10-01", "04-30", "08:00-16:00", None], ["05-01", "05-31", "08:00-19:00", "10:00-19:00"], ["06-01", "08-31", "08:00-20:00", "10:00-20:00"], ["09-01", "09-30", "08:00-19:00", "10:00-19:00"]])],
    "faial": [("Cabouco Velho", "r10015719", [WC, PLAY], ALWAYS), ("Falca", "r10015966", [PLAY], [["06-01", "09-30", "08:30-16:30", "09:00-21:00"], ["10-01", "05-31", None, None]]),
              ("Capelo", "w713717546", [WC, PLAY, DEER], [["08-01", "08-31", "08:30-21:00", "08:30-21:00"], ["06-01", "09-30", "08:30-16:30", "08:30-21:00"], ["10-01", "05-31", "08:30-16:30", "?"]]),
              ("Parque de Merendas do Cedro", "w382506166", [BBQ, WATER, ROOF], None), ("Parque de Merendas de Santana", "w442212858", [BBQ], None),
              ("Parque de Merendas da Lajinha", "w423233881", [BBQ, WATER], None), ("Parque de Merendas 5 de Outubro", "w378913828", [BBQ, WC, WATER, ROOF], None)],
    "flores": [("Luís Paulo Camacho", "r10016258", [WC, PLAY, DEER], [["11-01", "04-30", None, None], ["05-01", "06-30", "09:00-17:00", "11:00-20:00"], ["07-01", "08-31", "09:00-20:00", "10:00-20:00"], ["09-01", "09-30", "09:00-18:00", "10:00-19:00"], ["10-01", "10-31", "09:00-17:00", "11:00-17:00"]]),
               ("Boca da Baleia", "r10016413", [PLAY], ALWAYS)],
    "corvo": [],
}
# Coordenadas publicadas pelos Recursos Florestais: servem para apanhar um parque trocado.
OFFICIAL = {"Valverde": (36.9598, -25.1359), "Fontinhas": (36.9601, -25.0746), "Pinhal da Paz": (37.7861, -25.6400), "Água Retorta": (37.7701, -25.1764), "Cancela do Cinzeiro": (37.8007, -25.1632),
            "Cerrado dos Bezerros": (37.7440, -25.3656), "Chã da Macela": (37.7640, -25.5345), "Viveiro do Nordeste": (37.8292, -25.1484), "Lagoa das Patas": (38.7181, -27.2874), "Mata da Serreta": (38.7716, -27.3578),
            "Monte Brasil": (38.6493, -27.2241), "Viveiro da Falca": (38.7122, -27.2807), "Caldeira": (39.0296, -27.9795), "Macelas": (38.6815, -28.1691), "Sete Fontes": (38.7343, -28.2613), "Silveira": (38.6136, -27.9787),
            "Mistério de São João": (38.4177, -28.3612), "Prainha": (38.4853, -28.2427), "Quinta das Rosas": (38.5268, -28.4951), "Santa Luzia": (38.5422, -28.4287), "Cabouco Velho": (38.5985, -28.6813),
            "Falca": (38.5621, -28.6804), "Capelo": (38.5843, -28.7842), "Luís Paulo Camacho": (39.4630, -31.1572), "Boca da Baleia": (39.3927, -31.2074)}

slug = lambda s: re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode()).strip("-")
osm = {}
for e in json.loads(Path(sys.argv[1]).read_text("utf8"))["elements"]:
    p = e.get("center", e)
    osm[f"{e['type'][0]}{e['id']}"] = p["lat"], p["lon"]
    osm.setdefault(e["tags"].get("name", ""), (p["lat"], p["lon"]))

out = {}
for i in BOX:
    def at(name, key):
        lat, lon = osm[key]
        assert island(lat, lon) == i, f"{name} não está em {i}"
        return round(lat, 5), round(lon, 5)
    views, parks = [], []
    for name, key in VIEWS[i]:
        lat, lon = at(name, key)
        views.append({"id": slug(name), "nome": name, "alt": round(altitude(lat, lon)), "lat": lat, "lon": lon})
    for name, key, has, hours in PARKS[i]:
        lat, lon = at(name, key)
        if hours is not None:
            a, b = OFFICIAL[name]
            km = math.hypot((lat - a) * 111.32, (lon - b) * 111.32 * math.cos(math.radians(lat)))
            assert km < 1, f"{name}: a {km:.1f} km do sítio oficial"
        parks.append({"id": slug(name), "nome": name, "lat": lat, "lon": lon, "tem": has, **({"horas": hours} if hours else {})})
    views.sort(key=lambda v: -v["alt"])
    out[i] = {"miradouros": views, "parques": parks}
    print(i, [(v["nome"], v["alt"]) for v in views], len(parks))
rows = lambda items: "[" + ",".join("\n      " + json.dumps(x, ensure_ascii=False) for x in items) + ("\n    ]" if items else "]")
text = "{\n" + ",\n".join(f'  "{i}": {{\n    "miradouros": {rows(v["miradouros"])},\n    "parques": {rows(v["parques"])}\n  }}' for i, v in out.items()) + "\n}\n"
json.loads(text)
(ROOT / "apps/site/src/data/passeios.json").write_text(text, "utf8", newline="\n")

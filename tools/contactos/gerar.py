"""Telefones de cada ilha: junta a lista da Proteção Civil com o OpenStreetMap.

python gerar.py prox.html osm.json ../../content/telefones.json
prox.html: https://www.prociv.azores.gov.pt/proximidades
osm.json: Overpass, amenity=pharmacy|hospital|clinic|police|fire_station na caixa 36.8,-31.4,39.8,-24.9

Quando as fontes discordam, o número só entra se estiver decidido em FIXED, com a prova em docs/confirmacoes.md.
"""
import html, json, math, re, sys, unicodedata

FIXED = {  # nome na Proteção Civil -> número confirmado noutra fonte oficial, ou None se ficou por confirmar
    ("Hospitais", "Hospital de Santo Espírito da Ilha Terceira, E.P.E."): "295403200",
    ("Centros de Saúde", "Madalena"): "292240570",
    ("Centros de Saúde", "Velas"): "295412122",
    ("PSP", "Horta - Esquadra"): "292100000",
    ("PSP", "Angra do Heroísmo - Esquadra"): "295105500",
    ("Corpos de Bombeiros", "Corpo de Bombeiros de Santa Maria"): None,
    ("GNR", "Posto Territorial Da Horta"): "292202110",
}
KIND = {"Hospitais": "saude", "Centros de Saúde": "saude", "Corpos de Bombeiros": "bombeiros", "PSP": "policia", "GNR": "policia", "Farmácias": "farmacia"}
AMENITY = {"Hospitais": "hospital", "Centros de Saúde": "clinic|hospital|doctors", "Corpos de Bombeiros": "fire_station", "PSP": "police", "GNR": "police", "Farmácias": "pharmacy"}
BOX = {"corvo": (39.66, 39.74, -31.2, -31.0), "flores": (39.3, 39.6, -31.4, -31.0), "faial": (38.4, 38.7, -28.9, -28.59), "pico": (38.3, 38.6, -28.56, -28.0),
       "sao-jorge": (38.5, 38.8, -28.35, -27.7), "graciosa": (38.9, 39.2, -28.2, -27.9), "terceira": (38.6, 38.9, -27.5, -27.0), "sao-miguel": (37.6, 38.0, -26.0, -25.0), "santa-maria": (36.8, 37.1, -25.3, -24.9)}
NAMES = {
    "Hospital Horta, E.P.E.": "Hospital da Horta", "Hospital de Santo Espírito da Ilha Terceira, E.P.E.": "Hospital de Santo Espírito, Angra do Heroísmo",
    "Hospital do Divino Espírito Santo, E.P.E.": "Hospital do Divino Espírito Santo, Ponta Delgada",
    "Horta": "Centro de Saúde da Horta", "Madalena": "Centro de Saúde da Madalena", "São Roque": "Centro de Saúde de São Roque do Pico", "Lajes": "Centro de Saúde das Lajes do Pico",
    "Velas": "Centro de Saúde das Velas", "Calheta": "Centro de Saúde da Calheta", "Graciosa": "Centro de Saúde de Santa Cruz da Graciosa", "Praia da Vitória": "Centro de Saúde da Praia da Vitória",
    "Corvo": "Centro de Saúde do Corvo", "Lagoa": "Centro de Saúde da Lagoa", "Ribeira Grande": "Centro de Saúde da Ribeira Grande", "Povoação": "Centro de Saúde da Povoação",
    "Nordeste": "Centro de Saúde do Nordeste", "Santa Maria": "Centro de Saúde de Vila do Porto",
    "Corpo de Bombeiros de S. Roque do Pico": "Bombeiros de São Roque do Pico", "Corpo de Bombeiros da Calheta S. Jorge": "Bombeiros da Calheta", "Corpo de Bombeiros de Velas": "Bombeiros das Velas",
    "Corpo de Bombeiros de Ribeira Grande": "Bombeiros da Ribeira Grande", "Posto Territorial Da Horta": "GNR da Horta", "Posto Territorial de Vila do Porto": "GNR de Vila do Porto",
    "Destacamento Territorial De Angra do Heroísmo": "GNR de Angra do Heroísmo", "Posto Territorial de Ponta Delgada": "GNR de Ponta Delgada",
    "Farmácia Sta. Casa Mis. Sta. Cruz Flores": "Farmácia da Misericórdia, Santa Cruz", "Farmácia Sta. Casa Mis. Velas": "Farmácia da Misericórdia, Velas",
    "Farmácia Sta. Casa da Mis. Angra Heroísmo": "Farmácia da Misericórdia, Angra", "Farmácia Sta. Casa da Mis. Praia Vitória": "Farmácia da Misericórdia, Praia da Vitória",
    "Farmácia Santa Casa Misericórdia Ribeira Grande": "Farmácia da Misericórdia, Ribeira Grande", "Farmácia Santa Casa da Misercodia Nordeste": "Farmácia da Misericórdia, Nordeste",
    "Farmácia da Santa Casa da Misericórdia da Maia": "Farmácia da Misericórdia, Maia",
}
SKIP = {"Destacamento Territorial Da Horta", "Destacamento Territorial de Ponta Delgada", "Comando Regional dos Açores"}  # o mesmo número do posto, ou serviço interno
COMMON = set("farmacia posto farmaceutico de da do das dos e a s sta santa sao casa mis misericordia cruz".split())
digits = lambda t: re.sub(r"\D", "", t or "")
words = lambda t: set(re.findall(r"[a-z]+", unicodedata.normalize("NFD", t.lower()).encode("ascii", "ignore").decode())) - COMMON

page, osm, out = sys.argv[1:]
raw = re.search(r"JSON\.parse\('(.*?)'\);", open(page, encoding="utf8").read(), re.S)[1].replace('\\\\\\"', '\\"').replace("\\'", "'")
places = [(e.get("lat") or e["center"]["lat"], e.get("lon") or e["center"]["lon"], e["tags"]) for e in json.load(open(osm, encoding="utf8"))["elements"]]
book, left = {i: [] for i in BOX}, []
for x in json.loads(raw):
    k = x["categoria"]["nome"]
    if k not in KIND or not x["latitude"]: continue
    name = re.sub(r"\s+", " ", html.unescape(re.sub("<[^>]+>", "", re.search(r"<h5.*?</h5>", x["conteudo"], re.S)[0]))).strip()
    if name in SKIP or "Aeroportuaria" in name: continue
    t = re.search(r"Telefone</small></td><td>(.*?)</td", x["conteudo"], re.S)
    tel = digits(re.sub("<[^>]+>", " ", t[1]))[:9] if t else ""
    lat, lon = float(x["latitude"]), float(x["longitude"])
    isle = next(i for i, (s, n, w, e) in BOX.items() if s < lat < n and w < lon < e)
    near = [(math.hypot((a - lat) * 111000, (b - lon) * 87000), g) for a, b, g in places if re.fullmatch(AMENITY[k], g["amenity"])]
    if (k, name) in FIXED:
        tel = FIXED[k, name]
        if not tel: left.append(f"{isle}: {name}, fontes com números diferentes"); continue
    elif not re.fullmatch(r"29[256]\d{6}", tel): left.append(f"{isle}: {name}, sem número"); continue
    else:
        d, g = min(near, key=lambda q: q[0])
        # vários números no OpenStreetMap: basta um coincidir
        other = [digits(p)[-9:] for p in re.split("[;,]", g.get("phone") or g.get("contact:phone") or "") if p]
        if d < 150 and other and tel not in other: left.append(f"{isle}: {name}, {tel} aqui e {other[0]} no OpenStreetMap"); continue
        church = lambda t: "miseric" in t.lower() or " mis" in t.lower()
        same = lambda m, g: (m < 1000 and words(name) & words(g.get("name", ""))) or (m < 60 and church(name) and church(g.get("name", "")))
        if k == "Farmácias" and not any(same(m, g) for m, g in near):
            left.append(f"{isle}: {name}, {tel}, não está no OpenStreetMap com este nome"); continue
    label = NAMES.get(name) or re.sub(r"^Corpo de Bombeiros", "Bombeiros", name)
    if k == "Centros de Saúde" and not label.startswith("Centro"): label = f"Centro de Saúde de {name}"
    if k == "PSP" and name not in NAMES: label = f"PSP, {name.split(' - ')[0]}"
    label = re.sub(r"^Posto Territorial (?:de |da |das |do |Da |Das )?", "GNR, ", label)
    label = re.sub(r" (De|Da|Do)(?= )", lambda m: m[0].lower(), label).replace("S. Mateus", "São Mateus")
    book[isle].append({"tipo": KIND[k], "nome": label, "telefone": tel})
order = ["saude", "bombeiros", "policia", "farmacia"]
for v in book.values(): v.sort(key=lambda c: (order.index(c["tipo"]), not c["nome"].startswith("Hospital"), c["nome"]))
with open(out, "w", encoding="utf8", newline="\n") as f:
    f.write("{\n" + ",\n".join(f'  "{i}": [\n' + ",\n".join("    " + json.dumps(c, ensure_ascii=False) for c in v) + "\n  ]" for i, v in book.items()) + "\n}\n")
print(sum(map(len, book.values())), "contactos;", len(left), "de fora:"); print("\n".join(sorted(left)))

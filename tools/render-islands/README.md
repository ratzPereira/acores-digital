# Imagens das ilhas

Corre-se à mão, só quando se mudam as ilhas. Os originais ficam em `.cache/`.

```sh
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt   # em Linux e macOS: .venv/bin/python
.venv/Scripts/python render.py terceira
.venv/Scripts/python mosaico.py terceira
```

`render.py` faz a ilha inteira e `mosaico.py` faz os quadrados finos e o recorte de cada praia. Corre os dois, por esta ordem. A fotografia aérea (CC BY 4.0) fica em `.cache/orto/`: a primeira vez demora, as outras não. Pede os bocados um a um, com pausa; não corras mais de três ilhas ao mesmo tempo.

Escreve as imagens em `apps/site/public/ilhas/` e as coordenadas em `apps/site/src/data/ilhas.json`.

`python cortes.py` gera as silhuetas do painel (`apps/site/src/data/cortes.json`) a partir da cache do `render.py`.

`python luzes.py` gera as luzes da noite (`<ilha>-noite.avif`).

`python praias.py` gera `apps/site/src/data/praias.json` a partir de `aguas-balneares-2026.json`, a lista oficial transcrita do Jornal Oficial. A lista muda todos os anos, em abril.

`python trilhos.py` gera `apps/site/src/data/trilhos.json` e `apps/site/public/trilhos/<ilha>.json` a partir de `trilhos-oficiais.json` e do WFS oficial. Para atualizar os traçados, apaga `.cache/trilhos-*.geojson`.

`python viagens.py` gera `apps/site/src/data/viagens.json` e `apps/site/public/paragens/<ilha>.json` a partir do OpenStreetMap. Corre-o sempre que mudares as posições em `mapa.ts`. Para atualizar, apaga `.cache/viagens-*.json`.

`lagoas.py` dá ao `render.py` os contornos das lagoas do OpenStreetMap. Para os atualizar, apaga `.cache/osm-lagoas.json`.

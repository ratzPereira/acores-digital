# Imagens das ilhas

Corre-se à mão, só quando se mudam as ilhas. Os originais ficam em `.cache/`.

```sh
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt   # em Linux e macOS: .venv/bin/python
.venv/Scripts/python render.py terceira
```

Escreve as imagens em `apps/site/public/ilhas/` e as coordenadas em `apps/site/src/data/ilhas.json`.

`python cortes.py` gera as silhuetas do painel (`apps/site/src/data/cortes.json`) a partir da cache do `render.py`.

`python luzes.py` gera as luzes da noite (`<ilha>-noite.avif`).

`python praias.py` gera `apps/site/src/data/praias.json` a partir de `aguas-balneares-2026.json`, a lista oficial transcrita do Jornal Oficial. A lista muda todos os anos, em abril.

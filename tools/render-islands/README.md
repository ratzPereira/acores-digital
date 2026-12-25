# Imagens das ilhas

Corre-se à mão, só quando se mudam as ilhas. Os originais ficam em `.cache/`.

```sh
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt   # em Linux e macOS: .venv/bin/python
.venv/Scripts/python render.py terceira
```

Escreve as imagens em `apps/site/public/ilhas/` e as coordenadas em `apps/site/src/data/ilhas.json`.

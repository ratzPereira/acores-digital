-- Uma linha por pessoa, praia e pergunta. Apagada ao fim de 24 horas.
CREATE TABLE IF NOT EXISTS relatos (
  praia TEXT NOT NULL,
  tipo TEXT NOT NULL,
  valor TEXT NOT NULL,
  quando INTEGER NOT NULL,
  pessoa TEXT NOT NULL,
  ligacao TEXT NOT NULL,
  PRIMARY KEY (praia, tipo, pessoa)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS relatos_quando ON relatos (quando);
CREATE INDEX IF NOT EXISTS relatos_ligacao ON relatos (ligacao, quando);

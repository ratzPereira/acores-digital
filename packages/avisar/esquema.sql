-- Um telemóvel é só um endereço de entrega, dado pelo próprio browser. Não há nomes, emails nem números.
CREATE TABLE IF NOT EXISTS telemoveis (
  id TEXT PRIMARY KEY,
  endereco TEXT NOT NULL,
  desde INTEGER NOT NULL,
  ligacao TEXT -- código cifrado da ligação, apagado ao fim de uma hora: só serve para travar abusos
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS segue (tema TEXT NOT NULL, telemovel TEXT NOT NULL, PRIMARY KEY (tema, telemovel)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS segue_telemovel ON segue (telemovel);
-- O que já se viu nos dados, para só avisar do que é novo.
CREATE TABLE IF NOT EXISTS visto (chave TEXT PRIMARY KEY, quando INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS fila (telemovel TEXT PRIMARY KEY, desde INTEGER NOT NULL, tentativas INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;

# Propostas

## Praias e zonas balneares (por aprovar)

O João quer as praias como peça central: ver no sítio exato a água, o céu, o UV, as caravelas e a câmara.

### Desenho

O mapa ganha um terceiro nível: arquipélago, ilha, praia. Dentro de uma ilha, cada zona balnear é um ponto na costa. Ao tocar, a câmara desce até lá e abre uma ficha que responde a "vale a pena ir agora?".

Dentro da ilha, uma régua muda o que o mapa mostra: **Tempo**, **Praias**, e mais tarde **Trilhos**, **Mexer-se** e **Eventos**. Uma camada só aparece quando tiver dados.

### Fontes

| O que mostra | Fonte | Estado a 2026-12-25 |
| --- | --- | --- |
| Local e nome | OpenStreetMap (ODbL, com atribuição) | Disponível: 152 zonas, 96 com nome. Santa Maria não tem nenhuma com nome: completar à mão |
| Lista oficial | Portaria regional de 2026, 88 zonas segundo a imprensa | Falta obter o texto no Jornal Oficial |
| UV | IPMA, `forecast/meteorology/uv/uv.json` | Responde, com locais dos Açores |
| Ondulação e temperatura da água | Open-Meteo, já em uso | Grelha de cerca de 8 km: é o mar ao largo, não o da praia. Praias vizinhas dão o mesmo valor |
| Céu | Open-Meteo, já em uso | Um pedido por praia caberia no limite; o modelo não distingue praias próximas |
| Qualidade da água | Agência Europeia do Ambiente, por época | Licença por confirmar: o catálogo respondeu 503 |
| Caravelas | GelAvista (IPMA) | Sem API pública encontrada. Precisa de pedido: plancton@ipma.pt |
| Câmara | SpotAzores | Só com autorização escrita. Até lá não aparece, nem como link |

### Regras

- Sem registo de caravelas, a ficha diz "Sem informação sobre caravelas", nunca "sem caravelas".
- A qualidade da água é da época, não do dia: mostra-se sempre com o ano.
- A ficha nunca diz que é seguro nadar.

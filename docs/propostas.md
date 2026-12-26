# Propostas

## Praias e zonas balneares (aprovado em linhas gerais a 2026-12-25)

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
| Caravelas e bandeiras | **A comunidade**, decidido pelo João a 2026-12-25 (ver em baixo). O GelAvista fica como complemento, se responder | Precisa de servidor |
| Câmara | SpotAzores | Só com autorização escrita. Até lá não aparece, nem como link |

### Regras

- Sem registo de caravelas, a ficha diz "Sem informação sobre caravelas", nunca "sem caravelas".
- A qualidade da água é da época, não do dia: mostra-se sempre com o ano.
- A ficha nunca diz que é seguro nadar.

### Participação da comunidade

Quem está na praia diz o que vê: caravelas, bandeira, mar, lotação. É a primeira parte do site que precisa de receber dados, por isso vem depois das fichas das praias.

- **Onde:** Cloudflare Worker com base de dados D1, na mesma conta do R2. A confirmar os limites gratuitos antes de escrever código.
- **Sem conta e sem dados pessoais:** só praia, tipo e hora. Sem texto livre nem fotografias na primeira versão, para não haver o que moderar nem o que expor.
- **Contra abusos:** limite por ligação e verificação invisível. A localização, se for pedida, usa-se no aparelho e não se envia.
- **Validade curta:** um registo sai do ecrã ao fim de poucas horas e mostra sempre a hora e quantas pessoas o confirmaram.
- **Nunca parece oficial:** "Bandeira vermelha, segundo 3 pessoas, às 14:20". A bandeira é do nadador-salvador; na dúvida vale a que está na praia.
- **Sem registos é "ninguém disse nada hoje"**, nunca "sem caravelas".

## Ronda gráfica final (pedida pelo João a 2026-12-26)

O João aprovou o aspeto atual e quer, no fim, mais beleza e mais detalhe em todo o site. Fazer depois de todas as secções existirem.

## Fontes novas, por aprovar (2026-12-26)

- **Preços dos combustíveis automáticos.** O Jornal Oficial tem endereços previsíveis e o texto lê-se bem. Um job podia procurar o despacho no fim de cada mês e poupar a atualização à mão. A spec pede à mão, por isso fica à espera do João.
- **Avisos da Proteção Civil.** Tem uma [API pública e documentada](https://www.prociv.azores.gov.pt/developer), sem chave, com avisos do tempo, comunicados de sismos e notas à população. Respondeu bem a 2026-12-26. Serve para as páginas `/avisos` e `/sismos`. Falta confirmar as condições de uso.

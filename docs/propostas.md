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

- **Preços dos combustíveis automáticos.** O Jornal Oficial e o Fundo Regional recusam programas. O combustivel.com.pt tem a gasolina e o gasóleo e pede um contacto antes: a recolha está pronta e desligada (`pedidos.md`).
- **Comunicados da Proteção Civil.** Aprovado e feito: sismos sentidos no painel da ilha e em `/sismos`. Os avisos do tempo que lá vêm são os do IPMA, que já temos.

## O que os outros têm e ideias novas (2026-12-27, aprovadas e feitas)

- **SpotAzores e AZ Praias** já têm bandeira e estado da praia dados pelas pessoas. A AZ Praias é de duas pessoas do Faial: propor parceria em vez de competir.
- **Farmácias de serviço:** farmaciasdeservico.net tem os 19 concelhos, com horários do dia. Os termos deixam reproduzir com o nome da fonte, mas vendem o acesso automático (15 a 150 € por mês). Pedir antes de recolher. Até lá, ligação direta para a página de cada concelho.
- **Navios:** a Portos dos Açores remete para a plataforma JUL. A página do movimento portuário não respondeu (2026-12-27): por confirmar.
- **EDA:** não encontrei cortes programados publicados. **SMAS de Ponta Delgada:** tem avisos na página, todos os direitos reservados. **portal.azores.gov.pt:** 403, não insistir.
- **IDEiA Açores, dados abertos por explorar:** Reservas Florestais de Recreio, geossítios, RIAC, serviços de saúde, escolas, postos de turismo, surf, rede de bicicleta. Ver a licença de cada um.

Feito a 2026-12-27: miradouros tapados ou destapados; cartão do dia para partilhar; página "Hoje"; céu desta noite; parques de merendas; natureza por mês. A confirmação dos miradouros por quem lá está fica para quando a participação estiver ligada.
Por explorar: eclipse de 2 de agosto de 2027 (falta confirmar se se vê nos Açores).
Fora: necrologia, classificados e emprego (dados pessoais e moderação).

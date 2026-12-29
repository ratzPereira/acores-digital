# Confirmações

Todas verificadas a **2026-12-25**, salvo indicação. Estados: ✅ confirmado, ⚠️ confirmado mas muda o plano, ❓ a documentação não responde.

## Secção 2: infraestrutura

| Ponto | Estado | Resultado |
| --- | --- | --- |
| R2 exige método de pagamento? | ❓ | É obrigatório "complete the checkout flow to add an R2 subscription" ([docs](https://developers.cloudflare.com/r2/get-started/)). A documentação não diz se o checkout pede cartão. A página comercial diz "no credit card required"; um guia de terceiros diz que pode ser pedido. Só se sabe ao ativar na conta. Gratuito: 10 GB, 1 M de escritas e 10 M de leituras por mês. |
| Alternativa Workers KV | ✅ | 1 000 escritas e **100 000 leituras** por dia ([limites](https://developers.cloudflare.com/kv/platform/limits/)). |
| Limite do Cloudflare Pages | ✅ | 500 builds por mês, 20 000 ficheiros ([limites](https://developers.cloudflare.com/pages/platform/limits/)). O deploy usa Direct Upload a partir do GitHub Actions; a documentação não diz se conta para os 500 (uma resposta informal antiga diz que não). |
| Agendamentos do GitHub e 60 dias | ❓ | A regra confirma-se ([docs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)). O que conta como "atividade", e se commits do `GITHUB_TOKEN` contam, não está documentado. O heartbeat está escrito, mas não provado. |

## Secção 3: ilhas e pontos de mar

✅ Ids, coordenadas e áreas iguais a `distrits-islands.json`.

✅ Os 18 pontos estão no mar, a 2,5 a 3,5 km da costa (medido contra a linha de costa do OpenStreetMap). O Open-Meteo devolve ondulação, temperatura da água e nível do mar não nulos em todos.

Limitação: o modelo tem uma grelha de cerca de 8 km e usa a célula mais próxima. Em São Miguel norte, a célula fica a cerca de 11 km do ponto pedido.

## Secção 5: consumo do Open-Meteo

⚠️ Um pedido conta como mais do que um acima de **10 variáveis** ou **2 semanas** ([preços](https://open-meteo.com/en/pricing)). Ficamos em 10 (8 `current` + 2 `daily`) e em 5 no mar. Não há regra escrita para vários locais num só pedido; mesmo contando cada local como um, são cerca de 504 por dia em 10 000. Não acrescentar variáveis ao pedido "agora" sem rever isto.

## Secção 6: fontes

### 6.2 Avisos do IPMA: fuso ✅ UTC

A [página pública](https://www.ipma.pt/pt/otempo/prev-sam/) declara "Toda a Informação em horas UTC". Comparados dois avisos reais de precipitação com a API:

| Grupo | API | Página pública |
| --- | --- | --- |
| Central | `2026-12-24T20:30` a `2026-12-26T00:00` | 24 Dez 20:30 a 26 Dez 00:00 |
| Oriental | `2026-12-25T00:00` a `2026-12-26T06:00` | 25 Dez 00:00 a 26 Dez 06:00 |

### 6.3 Sismos do IPMA: fuso ✅ UTC

A documentação diz "data hora (TU)". Os sismos da área 3 que também constam do catálogo EMSC (em UTC) coincidem ao segundo.

### 6.4 Open-Meteo, `timezone` ✅

Um único `timezone=Atlantic/Azores` serve para as nove ilhas. A resposta é uma lista de nove, pela ordem pedida.

**Atenção:** com esse `timezone`, `current.time`, `sunrise` e `sunset` vêm em hora local sem indicação de fuso. Converter com `utc_offset_seconds`.

### 6.5 Mar ✅, marés ⚠️ não publicar

O endereço `https://marine-api.open-meteo.com/v1/marine` está certo.

Comparação com a [Tabela de Marés 2026 do Instituto Hidrográfico](https://loja.hidrografico.pt/ln/web/wp-content/uploads/2023/11/TabelaMare_I_2026_signed.pdf) (págs. 174 e 180 do PDF), 25 a 27 de dezembro, em UTC. O modelo adianta-se sempre:

| Porto | Marés comparadas | Diferença |
| --- | --- | --- |
| Angra do Heroísmo | 12 | 27 a 37 min |
| Ponta Delgada | 12 | 33 a 38 min |

Passa dos 30 minutos. O interruptor `tides` fica desligado. A diferença é quase constante, mas três dias não chegam para justificar uma correção.

### 6.6 Notícias ⚠️ precisa de autorização

| | Açoriano Oriental | RTP Açores |
| --- | --- | --- |
| robots.txt | Não proíbe `/noticia/` nem o feed | Não proíbe nada |
| RSS | **Existe**: `https://www.acorianooriental.pt/feed/rss.xml`, 25 notícias com data | Não: `/feed/` devolve HTML |
| Termos | [Proíbem](https://www.acorianooriental.pt/pagina/termos-e-condicoes-de-utilizacao) qualquer reprodução, total ou parcial, sem autorização, salvo usos livres como a citação | [Proíbem](https://media.rtp.pt/rgpd/termos-e-condicoes/) o mesmo e só permitem links para a **página principal**, salvo autorização escrita |

Pela regra da secção 6.6, ficam só atalhos: a página principal de cada jornal. Os interruptores `newsAcorianoOriental` e `newsRtpAcores` estão desligados.

### 6.7 Trilhos ✅

O [registo dos Percursos Pedestres Homologados](https://sma.idea.azores.gov.pt/geonetwork/srv/api/records/c9e7064d-dc9e-45e2-b26d-1de15b00cabc) e o do serviço WFS dizem "Acesso público sem restrições" e "acesso e uso sem condições". Citar a IDEiA Açores na mesma.

**Próximas horas (2026-12-25).** ✅ `hourly` com `forecast_hours=36` devolve 36 horas seguidas para os nove locais, em hora local com `utc_offset_seconds`, e inclui `uv_index`. Oito variáveis por hora e duas por dia: dentro das dez.

### Praias (2026-12-25)

| Fonte | Resultado |
| --- | --- |
| [Jornal Oficial, I série, n.º 46, 7 de abril de 2026](https://jo.azores.gov.pt/pdf/jornais/I-2026-046-S0.pdf) | ✅ 88 águas balneares com ilha, concelho, nome, código e época. O robots.txt não proíbe nada. **Muda todos os anos**: rever em abril |
| [APA, serviço INSPIRE "AM_BathingWaters"](https://inspire.apambiente.pt/getogc/services/INSPIRE/AM_BathingWaters/MapServer/WFSServer?request=GetCapabilities&service=WFS) | ✅ Os mesmos 88 códigos e nomes, com coordenadas. O serviço declara taxas e acesso "Sem restrições". Muitas coordenadas estão arredondadas e algumas erram mais de 1 km (Formosa, 5 km) |
| [Perfis das águas balneares](https://portal.azores.gov.pt/web/drpm/perfis-aguas-balneares), Governo Regional | ⛔ A página abre, os PDFs respondem 403 a programas. Parado aí |
| Agência Europeia do Ambiente, estado das águas balneares | ⛔ Licença CC BY 4.0, mas o serviço de dados está em baixo (503) e o de mapas responde 403 |
| APA, classificação da qualidade da água (SNIRH) | Existe e responde, mas sem licença declarada. **Falta autorização** para a mostrar |
| OpenStreetMap | ✅ ODbL. Só para a localização |
| NASA Black Marble 2016 | ✅ Domínio público, com crédito |

### Participação: limites gratuitos da Cloudflare (2026-12-26)

| Serviço | Grátis |
| --- | --- |
| [Workers](https://developers.cloudflare.com/workers/platform/limits/) | ✅ 100 000 pedidos por dia, 10 ms de processador por pedido, 5 tarefas agendadas por conta |
| [D1](https://developers.cloudflare.com/d1/platform/pricing/) | ✅ 5 milhões de linhas lidas e 100 000 escritas por dia, 500 MB por base de dados. Passado o limite dá erro, não cobra |
| [Turnstile](https://developers.cloudflare.com/turnstile/plans/) | ✅ Sem limite de verificações. Não usado por agora |

Cada visita com o site aberto lê os relatos de 5 em 5 minutos, ou seja, 12 pedidos por hora.

### Trilhos (2026-12-26)

| Fonte | Resultado |
| --- | --- |
| [WFS dos percursos pedestres](https://visualizador-idea.ambiente.azores.gov.pt/postgresql/externos/public/percursospedestres_azo/cgi-bin/qgis_mapserv.fcgi?request=GetCapabilities&service=WFS&version=1.0.0), Direção Regional do Turismo | ✅ Traçado, distância, duração e graus de oito ilhas. O [registo](https://sma.idea.azores.gov.pt/geonetwork/srv/api/records/c9e7064d-dc9e-45e2-b26d-1de15b00cabc) diz "acesso e uso sem condições", revisto a 6 de julho de 2026. O comprimento de cada linha bate certo com a distância oficial |
| O mesmo, para o Pico | ⚠️ Só os pontos de início. A camada `pp_pic` está no WMS mas não no WFS. Pedido em `pedidos.md` |
| Campo `situacao` do WFS | ⛔ **Não usar.** Dá os trilhos todos como abertos |
| [Alertas, Turismo dos Açores](https://trails.visitazores.com/pt-pt/alertas) | ✅ 18 trilhos fechados nesse dia. O robots.txt permite, com 10 segundos entre pedidos, que respeitamos. Sem licença declarada: usamos só código e estado, com ligação |
| [Grandes Rotas](https://trails.visitazores.com/pt-pt/grand-routes) | ✅ O fecho vem escrito no nome ("Etapa 2 Encerrada") e não aparece nos alertas |
| Fichas de cada trilho | ✅ Nome, distância, tempo e grau. Têm GPX, mas sem licença: ligamos à página, não copiamos |
| [Significado dos graus](https://trails.visitazores.com/pt-pt/sinais-e-codigos) | ✅ Esforço, perigosidade e avaliação global, e as marcas de 500 em 500 m |

### Viajar (2026-12-26)

| Fonte | Resultado |
| --- | --- |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL) | ✅ Linhas de barco com traçado, duração e época, os nove aeroportos e 1113 paragens. A rede anual (Azul, Verde e Rosa) coincide com o que a Atlânticoline publicou no [LinkedIn](https://pt.linkedin.com/company/atlanticoline) |
| [Atlânticoline](https://www.atlanticoline.pt/) | ⛔ O robots.txt proíbe os programas da Anthropic (`ClaudeBot`, `anthropic-ai`): só se leu o robots.txt. Permite outros, mas a secção 8 da spec exige autorização. Só ligação |
| [Estado dos voos, SATA](https://www.azoresairlines.pt/pt-pt/flight-status?mode=departure&departure=PDL&date=TD) | ✅ A ligação aceita o código do aeroporto. Experimentada com PDL, GRW e CVU: responde nos três, e mostra os voos do dia em PDL e GRW; em CVU não apareceu nenhum. Só ligação |
| ANA, Ponta Delgada | ⚠️ A página existe, mas o site responde a programas com uma barreira (Incapsula). Só ligação, por abrir à mão |
| [dados.gov.pt](https://dados.gov.pt/datasets/?q=gtfs) | ❌ Nenhum GTFS dos Açores. No NAP Portugal também não apareceu nenhum nas pesquisas; o catálogo não foi percorrido |
| [AzoresBus](https://azoresbus.pt/), [MobiAzores](https://www.mobiazores.pt/) | ✅ Respondem. Só ligação |
| [Portal dos Transportes](https://transportes.azores.gov.pt/index.php/mobilidade/land-travel) | ⚠️ Não respondeu a partir daqui; está indexado nos motores de busca. Confirmar à mão que a ligação abre |

### Festas e feriados (2026-12-26)

| O quê | Resultado |
| --- | --- |
| Feriados nacionais e Dia dos Açores | ✅ 13 nacionais, mais a segunda-feira do Espírito Santo (Decreto Legislativo Regional 19/2006/A, citado por [zavo.pt](https://zavo.pt/feriados-municipais/distrito/acores)) |
| Feriados municipais | ✅ 18 dos 19 iguais em [zavo.pt](https://zavo.pt/feriados-municipais/distrito/acores) e [icalendario.pt](https://icalendario.pt/feriados/municipais/). Podem ter bebido uma da outra. A tabela oficial da Região não apareceu |
| Praia da Vitória | ✅ 11 de agosto, desde 2004 ([Praia Expresso](https://praiaexpresso.com/2020/08/11/feriado-municipal-da-praia-da-vitoria-homenagem-aos-antigos-combatentes/)). O icalendario.pt ainda dá 20 de junho |
| Povoação | ⚠️ As duas listas dão o dia a seguir ao Corpo de Deus. Por confirmar com a câmara |
| Festas com data marcada todos os anos | ⚠️ Só a altura do ano, pelas edições anteriores: Semana do Mar ([2026](https://radiolumena.com/semana-do-mar-2026-decorre-de-31-de-julho-a-9-de-agosto/)), Semana dos Baleeiros ([2026](https://jornalacores9.pt/2026/08/17/semana-dos-baleeiros-nas-lajes-do-pico-de-24-e-30-de-agosto/)), Velas, Calheta, Madalena, São Roque, Graciosa, Flores e Maré de Agosto em guias que nem sempre concordam |
| Agenda de eventos aberta | ❌ Nenhuma encontrada para os Açores. A Viral Agenda tem API, com chave |

### Telefones e combustíveis (2026-12-26)

| O quê | Resultado |
| --- | --- |
| Preços máximos de dezembro | ✅ Lidos no [Jornal Oficial, I Série, n.º 153](https://jo.azores.gov.pt/pdf/jornais/I-2026-153-S0.pdf), de 30 de novembro: Despachos Normativos 36/2026 (agrícola e pesca) e 37/2026 (gasolina, gasóleo e gás). O robots.txt não proíbe nada |
| Linha 1400 para farmácias nos Açores | ❌ Não confirmada. Não se usa |
| Linha de Saúde Açores, 808 24 60 24 | ✅ [Proteção Civil](https://www.prociv.azores.gov.pt/contactos), [Unidade de Saúde do Faial](https://usifaial.saude.azores.gov.pt/inicio-2/em-situacoes-de-emergencia/) e [Universidade dos Açores](https://www.uac.pt/pt-pt/saude), que diz 24 horas e farmácias de serviço. ⚠️ O custo não é claro: a Proteção Civil diz "gratuita" numa notícia de 2020 e "custo de chamada local" nos contactos. O site não fala em preço |
| Intoxicações, 800 250 250 | ✅ Proteção Civil e Unidade de Saúde do Faial |
| Proteção Civil, 295 401 400 | ✅ Página de contactos da própria, com o horário |
| EDA, 800 20 25 25 | ✅ Folheto do centro de atendimento da EDA (julho de 2024): gratuita, avarias 24 horas |
| SOS Ambiente, 800 292 800 | ⚠️ Página do SOS Cagarro no portal do Governo e notícias do Governo, vistas só através do motor de busca, e página de sinais dos trilhos |
| CIVISA | ⚠️ 296 650 147 aparece em civisa.pt através do motor de busca; o site não respondeu daqui. Não se usa |
| Telefones por ilha | ✅ Lista [Na Proximidade](https://www.prociv.azores.gov.pt/proximidades) da Proteção Civil (151 sítios), comparada com o OpenStreetMap por `tools/contactos/gerar.py`. Entram 99 |
| Hospital da Terceira | ✅ 295 403 200 (anúncios em Diário da República). A lista da Proteção Civil traz 295 240 000, que se rejeitou |
| Centros de Saúde da Madalena e das Velas | ✅ 292 240 570 e 295 412 122, os que constam no portal migrante.azores.gov.pt, visto através do motor de busca |
| Farmácias | ⚠️ Só entram as que têm o mesmo nome no OpenStreetMap, ali perto. As outras estão em `telefones-por-confirmar.md` |

### Fotografia aérea e sismos sentidos (2026-12-26)

| O quê | Resultado |
| --- | --- |
| Ortofotomapas de 2024, 10 cm, nove ilhas | ✅ [Metadados oficiais](https://sma.idea.azores.gov.pt/geonetwork/srv/api/records/3003697b-38aa-4338-b345-05c76882d15c): "Acesso público sem restrições" e CC BY 4.0, em cada ilha. WMS em `ambiente.azores.gov.pt/qgisserver/<ilha>/orto2024`. Não há robots.txt. Descarregam-se uma vez, para gerar as imagens; o site nunca lá vai |
| Lagoa do Fogo | ✅ Em 2024 tinha nuvens. O mesmo serviço traz um voo de 2021 só para essa zona, com a mesma licença |
| Interface da Proteção Civil | ✅ [Documentada para programadores](https://www.prociv.azores.gov.pt/developer), sem chave. Os avisos legais do site falam de dados pessoais e não limitam o uso dos comunicados. Li os 45 comunicados de sismos de 2026 |
| "Notas à população" | ⚠️ Nos últimos 150 registos só há avisos do tempo e sismos. Outros tipos são ignorados até haver um exemplo real |
| Nomes dos graus de Mercalli | ✅ [IPMA](https://www.ipma.pt/pt/enciclopedia/geofisica/escalas.macro/index.html) |
| Pesquisa do Jornal Oficial (`/api/public/search/ato`) | ❌ 403 ao terceiro tipo de pedido, a 2026-12-26. Parámos, sem contornar. O robots.txt não proíbe |
| Jornal Oficial e página de preços do Fundo Regional (`portal.azores.gov.pt/web/fracde`), segunda tentativa | ❌ Um pedido a cada, a 2026-12-26, a pedido do João. Os dois respondem com a verificação "Just a moment..." da Cloudflare, que é um CAPTCHA. Parámos |
| [combustivel.com.pt, Açores](https://combustivel.com.pt/precos-combustiveis-acores/) | 🟡 O robots.txt permite e há versão em Markdown. Os valores de dezembro são iguais aos que lemos no Jornal Oficial. Só tem gasolina 95 e gasóleo. As [condições](https://combustivel.com.pt/desenvolvedores/) pedem um contacto antes de usar os dados num produto: recolha pronta, desligada até haver resposta |

### Touradas à corda (2026-12-26)

- **Câmara da Praia da Vitória** (cmpv.pt): não tem robots.txt (404). A agenda mensal dá a freguesia, a rua, a hora e o ganadeiro de cada tourada. Falta autorização para a mostrar.
- **Câmara de Angra** (angradoheroismo.pt): o robots.txt permite. Só publica uma lista anual em texto, sem ruas nem horas.
- **Sinais e duração:** Decreto Legislativo Regional 5/2018/A, lido no Diário da República. Um foguete: touro na rua. Dois: touro recolhido. No máximo quatro touros e três horas na Terceira.
- ⚠️ **Época, de 1 de maio a 15 de outubro:** vem do resumo da lei num motor de busca. O Decreto Legislativo Regional 16/2023/A, artigo 49, não foi lido por inteiro.
- ⚠️ **Lista das touradas tradicionais** (Resolução 38/2017): está no Jornal Oficial, que recusa programas. Não foi lida.

### Miradouros, parques, céu e natureza (2026-12-27)

- **NOAA, Aviation Weather Center** (`aviationweather.gov/api/data/metar`): medições METAR dos nove aeroportos, de 30 em 30 minutos. Domínio público, uso livre; não se pode dizer que é nosso, sugerir apoio da NOAA nem apresentar dados alterados como oficiais (weather.gov/disclaimer). Sem robots.txt. Nem todos os aeroportos medem de noite.
- **Validação da previsão das nuvens:** medições arquivadas (Iowa State University) de Ponta Delgada, Lajes e Horta, de 1 de janeiro a 20 de dezembro de 2026, das 8 às 20 h UTC, contra a previsão do Open-Meteo, a 500, 750 e 900 m. Quando a previsão dizia "tapado", acertava só 16 a 46% das vezes. **Não se publica.**
- **Quanto dura uma medição:** ao fim de 1 hora continua certa em 89 a 96% dos casos; ao fim de 2 horas, em 86 a 94%. Quando diz "tapado", acerta menos: 66 a 80% ao fim de 1 hora e 57 a 70% ao fim de 2. Daí o limite de 2 horas e a palavra "deve". ⚠️ Medido à altitude do aeroporto, não nas serras.
- **Miradouros:** localização do OpenStreetMap (ODbL), altitude do Copernicus DEM, nomes cruzados com o catálogo do Governo (viewpoints.azores.gov.pt) e com a Câmara do Corvo. ⚠️ O catálogo passou a pedir verificação humana em 2 das 123 páginas: parámos e não se volta lá com programas.
- **Parques de merendas:** Recursos Florestais (drrf.azores.gov.pt, sem robots.txt): horários, equipamentos e coordenadas. No catálogo IDEiA, as Reservas Florestais de Recreio têm licença CC-BY 4.0. Fora da lista: Fajã do Rodrigo (encerrada temporariamente) e Viveiro das Furnas (sem merendas). Corvo: nenhum confirmado.
- **Chuvas de estrelas:** calendário de 2027 da International Meteor Organization, tabela 5. Fases da lua conferidas com a tabela 4.
- **SOS Cagarro:** campanha de 1 de outubro a 15 de novembro, linha 800 292 800 (educarparaoambiente.azores.gov.pt). O que fazer com um cagarro caído: SPEA Açores e folheto da campanha.
- **Épocas da natureza:** ⚠️ vêm de guias e notícias, não de uma fonte oficial única. Cagarros e garajaus: SPEA e Observador. Baleias: Universidade do Porto e Visit Portugal. Hortênsias e aves americanas: guias de viagem. Camélias: whatson.azores.gov.pt.
- **farmaciasdeservico.net:** vende o acesso automático. Usamos só a ligação para cada concelho. A lista é válida das 9 às 9 h.
- **Não usados:** Geofabrik (o robots.txt proíbe os ficheiros), serviço WFS das reservas florestais (devolve uma página, não dados) e turismo.azores.gov.pt (robots.txt com regras próprias para programas, não lidas).

## 29 de dezembro de 2026 · Revisão móvel e atualidade

- Às 09h11 dos Açores a última leitura publicada dos avisos era das 02h41. Confirmado na [comparação das ilhas](https://na-ilha.pages.dev/) e na Terceira que os avisos por confirmar coexistiam com sugestões de saídas. A [recolha manual](https://github.com/ratzPereira/acores-digital/actions/runs/52508913985) recuperou as nove fontes às 10h17.
- O [GitHub pode atrasar ou omitir rondas](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). A consulta à lista de publicações do Worker na Cloudflare devolveu HTTP 403. A verificação parou aí. Mantemos a recolha no GitHub e medimos a idade dos dados publicados.
- Conferidos os nove perfis, as 18 descobertas e os ficheiros horários de previsão e mar validados com Zod em produção. O teste em Chrome a 390 × 844 colocou o início da grelha da Terceira nos 373 px e a natureza em Hoje nos 3904 px.

## 29 de dezembro de 2026 · Hoje, Pico e combustíveis

- No [Pico em produção](https://na-ilha.pages.dev/hoje/pico/), a 390 px, o Índice aberto deslocou-se de x 210 para 20 e de y 154 para 209. A Lua já usa a fase calculada para a noite local. Confirmados os cortes de relevo das nove ilhas em `cortes.json`.
- A alteração mensal no dia 1 consta do [Despacho Normativo 33/2026](https://files.diariodarepublica.pt/bases_especiais/legacor/2026/10/30/1189840875.pdf). O [Despacho Normativo 39/2025](https://jo.azores.gov.pt/pdf/jornais/I-2025-163-S0.pdf#page=12) saiu a 30 de dezembro para vigorar a 1 de janeiro de 2026. A data da publicação varia.
- [Preço dos combustíveis baixa em janeiro nos Açores](https://acores.rtp.pt/radio/preco-dos-combustiveis-baixa-em-janeiro-nos-acores/) · RTP Açores, 29 de dezembro. Ainda sem despacho confirmado para janeiro de 2027. Manter no site apenas preços validados pelo Jornal Oficial.

## 29 de dezembro de 2026 · Recolha mensal dos despachos

- Mantém-se a paragem nas pesquisas do Jornal Oficial e do Fundo Regional. O [Diário da República](https://diariodarepublica.pt/dr/home) disponibiliza a sua própria pesquisa de legislação. O robots.txt remeteu para a página de erro sem diretivas. Consultados os [avisos legais](https://diariodarepublica.pt/dr/geral/avisos-legais). Na pesquisa por «preços máximos de venda ao público», por data mais recente, confirmámos os resultados identificados como atos do Jornal Oficial dos Açores.
- Conferidos os originais da I série, n.º 153 de 30 de novembro, [37/2026](https://diariodarepublica.pt/dr/detalhe/despacho-normativo/37-2026-1201599075) e [36/2026](https://diariodarepublica.pt/dr/detalhe/despacho-normativo/36-2026-1201581675), e n.º 139 de 30 de outubro, [33/2026](https://diariodarepublica.pt/dr/detalhe/despacho-normativo/33-2026-1189840875) e [32/2026](https://diariodarepublica.pt/dr/detalhe/despacho-normativo/32-2026-1189879175). O texto distingue quatro tipos de butano, dois usos na pesca e a data de entrada em vigor. Os seis valores de dezembro coincidem com os do projeto. Ainda não surgiram os de janeiro.
- O [GitHub](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow) não inicia outro fluxo com o push do token automático. É preciso pedir explicitamente a publicação após gravar os preços.

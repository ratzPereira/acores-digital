# Açores Digital: especificação para o Claude Code

Versão 1.0, 24 de dezembro de 2026. O nome "Açores Digital" é provisório.

## 0. Como usar este ficheiro

És o agente de implementação. O João decide produto, design e contactos com entidades; tu implementas.

1. Lê o ficheiro inteiro antes de escrever código.
2. Trabalha uma fase de cada vez (secção 13). No fim de cada fase, corre os testes, mostra o resultado e **para** para revisão.
3. Tudo o que está marcado **CONFIRMAR** tem de ser verificado contra a fonte real antes de haver código que dependa disso. Regista o resultado em `docs/confirmacoes.md`, com data.
4. Não acrescentes fontes de dados que não estejam aqui. Propõe-nas em `docs/propostas.md`.
5. Se uma fonte recusar o acesso (403, CAPTCHA, robots.txt), não contornes. Regista, desliga o adaptador e segue.
6. Nunca inventes dados para preencher um ecrã. Sem dados, o ecrã diz que não há dados.

Os formatos de API descritos na secção 6 foram lidos nas próprias APIs ou na documentação a 24 de dezembro de 2026.

## 1. O que é

Um site único, gratuito e sem publicidade onde quem vive nos Açores vê o que se passa na sua ilha. Entra-se por um mapa das nove ilhas vistas de cima, com o estado real de cada uma. Toca-se numa ilha e abre-se a página dela.

**Frase que orienta as decisões:** abrir o site de manhã e saber, em cinco segundos, como está a minha ilha hoje.

**Público:** quem vive nas ilhas, primeiro. Emigrantes e turistas usam o mesmo site, sem páginas próprias na versão 1.

### Princípios que não se negoceiam

- **Serviço público.** Sem publicidade, sem contas, sem subscrições, sem cookies de rastreio. As licenças do IPMA e do Open-Meteo dependem disto.
- **Nove ilhas desde o primeiro dia.** O Corvo tem a mesma qualidade de página que São Miguel.
- **Agregar com licença.** Só se mostra o que a fonte permite (secção 7). O resto é um link.
- **Honestidade dos dados.** Cada bloco mostra a fonte e a hora da recolha. "Sem dados" nunca pode parecer "está tudo bem".
- **Custo zero além do domínio.**

### Fora de âmbito na versão 1

Contas, comentários, app nativa, notificações push, tradução, pesquisa global, submissão de eventos por formulário, backend próprio, base de dados.

## 2. Stack e arquitetura

| Peça | Escolha | Porquê |
| --- | --- | --- |
| Linguagem | TypeScript estrito | Tipos partilhados entre jobs e site |
| Site | Astro, saída estática; React só no mapa | Páginas quase sem JavaScript |
| Jobs | Scripts TypeScript em GitHub Actions | Gratuito em repositórios públicos |
| Dados | Ficheiros JSON num bucket Cloudflare R2, servidos em `dados.<domínio>` | Atualizar dados sem refazer o site |
| Alojamento | Cloudflare Pages | Plano gratuito |
| Validação | Zod | Rejeita respostas estragadas antes de as publicar |
| Testes | Vitest e Playwright | |
| Imagens das ilhas | Python (rasterio, numpy, Pillow), corrido à mão | Só corre quando se mudam as ilhas |

```
fontes ──> jobs (GitHub Actions) ──> valida (Zod) ──> JSON no R2 ──> site (browser lê o JSON)
                     │                    │
                     └── falhou ──────────┴──> mantém a última versão boa e marca "stale"
```

Regras:

- O browser **nunca** chama as fontes externas. Lê apenas `dados.<domínio>/*.json`.
- Um job por fonte. Se uma fonte falhar, as outras não dão por isso.
- Um job que falhe não apaga nem substitui a última versão boa.
- Não usar Cloudflare Workers para recolher dados: o plano gratuito dá 10 ms de CPU por execução e 5 agendamentos por conta.
- User-Agent identificável em todos os pedidos: `AcoresDigital/1.0 (+https://<domínio>/sobre; <email>)`.

**CONFIRMAR** na fase 0:

- Se o R2 gratuito exige método de pagamento na conta. Se o João não quiser, a alternativa é o Workers KV (1 000 escritas por dia no plano gratuito).
- O limite mensal de builds e deploys do Cloudflare Pages gratuito.
- Em repositórios públicos, o GitHub desliga os agendamentos após 60 dias sem atividade. Implementa um commit semanal automático em `status/heartbeat.json` e confirma que conta como atividade.

### Estrutura do repositório

```
/
├─ apps/site/              Astro
│  ├─ src/pages/           index, [ilha], avisos, sismos, fontes, sobre, estado
│  ├─ src/components/
│  └─ public/ilhas/        imagens geradas das ilhas
├─ packages/core/          tipos, schemas Zod, islands.ts, datas, unidades
├─ packages/jobs/
│  ├─ src/sources/<id>/    fetch.ts, parse.ts, parse.test.ts, fixtures/
│  └─ src/run.ts           corre um job, valida, publica
├─ content/                dados mantidos à mão (combustíveis, atalhos, trilhos)
├─ tools/render-islands/   Python
├─ docs/                   confirmacoes.md, propostas.md, decisoes.md
└─ .github/workflows/
```

## 3. As nove ilhas

Fonte única: `packages/core/src/islands.ts`. Ids, coordenadas e áreas de aviso vêm do IPMA (`distrits-islands.json`).

| id | Nome | Grupo | `globalIdLocal` | Aviso | Lat | Lon | Local IPMA |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `santa-maria` | Santa Maria | Oriental | 3410100 | AOR | 36.9563 | -25.1409 | Vila do Porto |
| `sao-miguel` | São Miguel | Oriental | 3420300 | AOR | 37.7415 | -25.6677 | Ponta Delgada |
| `terceira` | Terceira | Central | 3430100 | ACE | 38.6700 | -27.2200 | Angra do Heroísmo |
| `graciosa` | Graciosa | Central | 3440100 | ACE | 39.0800 | -28.0000 | Santa Cruz da Graciosa |
| `sao-jorge` | São Jorge | Central | 3450200 | ACE | 38.6842 | -28.2133 | Velas |
| `pico` | Pico | Central | 3460200 | ACE | 38.5325 | -28.5237 | Madalena |
| `faial` | Faial | Central | 3470100 | ACE | 38.5363 | -28.6315 | Horta |
| `flores` | Flores | Ocidental | 3480200 | AOC | 39.4500 | -31.1300 | Santa Cruz das Flores |
| `corvo` | Corvo | Ocidental | 3490100 | AOC | 39.6700 | -31.1200 | Vila do Corvo |

O IPMA dá **um ponto por ilha**. A interface diz sempre o local ("Ponta Delgada"), nunca "em toda a ilha".

**Pontos de mar:** dois por ilha, costa norte e costa sul, porque o mar raramente está igual dos dois lados. Escolhe coordenadas no mar, a 2 a 4 km da costa, verifica que o Open-Meteo devolve ondulação não nula e guarda-as no mesmo ficheiro.

## 4. Modelo de dados

Todos os ficheiros publicados usam o mesmo envelope:

```ts
type Envelope<T> = {
  source: string;          // id do adaptador, ex. "ipma-warnings"
  sourceName: string;      // "IPMA"
  sourceUrl: string;       // página para humanos
  attribution: string;     // texto exigido pela licença
  fetchedAt: string;       // ISO 8601 UTC, última recolha com sucesso
  staleAfter: string;      // ISO 8601 UTC, a partir daqui mostra-se como antigo
  data: T;
};
```

Tipos principais:

```ts
type IslandId = "santa-maria" | "sao-miguel" | "terceira" | "graciosa" | "sao-jorge"
  | "pico" | "faial" | "flores" | "corvo";

type DailyForecast = { island: IslandId; date: string; tMin: number | null; tMax: number | null;
  rainProb: number | null; windDir: string | null; windClass: number | null; weatherType: number | null };

type Now = { island: IslandId; temp: number; rain: number; cloud: number; wind: number; gust: number;
  windDirDeg: number; code: number; isDay: boolean; sunrise: string; sunset: string };

type Warning = { area: "AOR" | "ACE" | "AOC"; islands: IslandId[]; type: string;
  level: "yellow" | "orange" | "red"; text: string; start: string; end: string };

type Sea = { island: IslandId; coast: "norte" | "sul"; hourly: { time: string; waveHeight: number | null;
  waveDir: number | null; wavePeriod: number | null; seaTemp: number | null; level: number | null }[] };

type Tide = { island: IslandId; kind: "preia-mar" | "baixa-mar"; time: string; heightM: number };

type Quake = { time: string; lat: number; lon: number; depthKm: number | null; magnitude: number | null;
  region: string; nearest: IslandId | null; distanceKm: number | null; felt: string | null };

type NewsItem = { id: string; title: string; url: string; outlet: string; firstSeenAt: string;
  islands: IslandId[] };

type FuelPrice = { product: string; priceEur: number; validFrom: string; actUrl: string };

type Trail = { code: string; name: string; island: IslandId; km: number | null; difficulty: string | null;
  duration: string | null; url: string };

type Shortcut = { id: string; islands: IslandId[]; label: string; url: string; kind: string; note?: string };
```

**Horas:** guardar em UTC, mostrar em `Atlantic/Azores`. Nunca calcular com o fuso do visitante; quem abre o site no Canadá vê a hora dos Açores, com essa indicação.

**Ficheiros publicados:** `now.json`, `forecast.json`, `warnings.json`, `sea.json`, `tides.json`, `quakes.json`, `news.json` e `status.json`. O último tem a última recolha e o último erro de cada job.

## 5. Agendamento

| Job | Frequência | Marca como antigo após |
| --- | --- | --- |
| `ipma-warnings` | 30 min | 2 h |
| `ipma-seismic` | 30 min | 3 h |
| `openmeteo-now` | 30 min | 2 h |
| `ipma-forecast` | 3 h | 12 h |
| `news` | 1 h | 6 h |
| `openmeteo-sea` (inclui marés) | 6 h | 24 h |

Quando um job falha três vezes seguidas, abre automaticamente uma issue no GitHub com a fonte, o erro e a última recolha boa. Só uma issue aberta por fonte; fecha-se sozinha quando o job recuperar. É o João que as recebe e trata.

Escolhe minutos fora do 0 e do 30. O GitHub pode atrasar os agendamentos; por isso o limite de "antigo" é largo.

O consumo do Open-Meteo fica em cerca de 504 localizações por dia (9 ilhas × 48 + 18 pontos de mar × 4). O limite gratuito é de 10 000 pedidos por dia. **CONFIRMAR** se pedir muitas variáveis conta como mais do que um pedido.

## 6. Fontes da versão 1

### 6.1 IPMA: previsão diária

`GET https://api.ipma.pt/open-data/forecast/meteorology/cities/daily/{globalIdLocal}.json`

```json
{ "owner": "IPMA", "country": "PT", "globalIdLocal": 3430100, "dataUpdate": "…",
  "data": [ { "precipitaProb": "100.0", "tMin": "15.0", "tMax": "18.0", "predWindDir": "S",
    "idWeatherType": 9, "classWindSpeed": 2, "classPrecInt": 2, "longitude": "-27.2200",
    "latitude": "38.6700", "forecastDate": "2026-12-24" } ] }
```

- Cinco dias por local.
- `tMin`, `tMax`, `precipitaProb`, `latitude` e `longitude` são **strings**; `idWeatherType`, `classWindSpeed` e `classPrecInt` são números.
- `classPrecInt` pode faltar nos dias mais afastados: tratar como opcional.
- As tabelas de texto (tipo de tempo, classe de vento, classe de precipitação) e os ícones estão ligados em https://api.ipma.pt/. Guarda uma cópia das tabelas em `packages/core`.

### 6.2 IPMA: avisos

`GET https://api.ipma.pt/open-data/forecast/warnings/warnings_www.json`

- A raiz é um **array**. Campos: `text`, `awarenessTypeName`, `idAreaAviso`, `startTime`, `awarenessLevelID`, `endTime`.
- Filtra `idAreaAviso` por `AOR`, `ACE` e `AOC`. Um aviso aplica-se a todas as ilhas do grupo.
- Os itens `green` são "sem aviso": descarta-os. Prevê `yellow`, `orange` e `red`; a 24 de dezembro só apareciam `green` e `yellow`.
- Tipos vistos: Agitação Marítima, Nevoeiro, Tempo Quente, Tempo Frio, Precipitação, Neve, Trovoada, Vento. Aceita tipos novos sem falhar.
- **CONFIRMAR** o fuso de `startTime` e `endTime`, que vêm sem indicação. Compara um aviso dos Açores com a página pública do IPMA. Um erro de uma hora aqui é grave.
- O texto do aviso mostra-se tal como vem, sem resumir.

### 6.3 IPMA: sismos

`GET https://api.ipma.pt/open-data/observation/seismic/3.json` (área 3 = Açores, últimos 30 dias)

- Topo: `idArea`, `country`, `lastSismicActivityDate`, `updateDate`, `owner`, `data`.
- Itens: `time`, `lat`, `lon`, `depth`, `magnitud` (sem "e"), `magType`, `obsRegion`, `sensed`, `degree`, `local`, `source` e referências.
- `lat`, `lon` e `magnitud` são strings; `depth` é número; `sensed`, `degree` e `local` podem ser `null`.
- `dataUpdate` pode trazer `2099-12-31T00:00:00`: ignora.
- Trata magnitudes negativas ou vazias como "sem valor".
- **CONFIRMAR** o fuso de `time`.
- Texto fixo na página: "O IPMA não lista todos os microssismos. Para a vigilância sismovulcânica, consulta o CIVISA."

### 6.4 Open-Meteo: estado atual

`GET https://api.open-meteo.com/v1/forecast`

- `latitude` e `longitude` com as nove ilhas separadas por vírgulas. A resposta passa a ser uma **lista**, pela mesma ordem.
- `current=temperature_2m,precipitation,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,is_day`
- `daily=sunrise,sunset`, que obriga a enviar `timezone`. **CONFIRMAR** se com vários locais basta um valor ou se é preciso repetir `Atlantic/Azores` nove vezes.
- Serve o mapa e o bloco "agora". É um modelo, não uma estação: escrever "estimativa".
- Atribuição: "Dados meteorológicos: Open-Meteo.com", com link, licença CC BY 4.0.

### 6.5 Open-Meteo: mar e marés

`GET https://marine-api.open-meteo.com/v1/marine` (**CONFIRMAR** o endereço na documentação)

- `hourly=wave_height,wave_direction,wave_period,sea_surface_temperature,sea_level_height_msl`
- `sea_level_height_msl` inclui a maré. Calcula preia-mar e baixa-mar pelos extremos da série horária, com interpolação parabólica entre as três horas à volta do extremo.
- A documentação avisa que a precisão junto à costa é limitada e que não serve para navegação. Junto às marés, sempre visível: **"Estimativa. Não usar para navegação."** Arredonda as horas a 10 minutos, com "cerca das".
- Compara os resultados de três dias, em Angra e Ponta Delgada, com a tabela oficial do Instituto Hidrográfico. Se a diferença passar de 30 minutos, não publiques marés e avisa o João.

### 6.6 Notícias

Fontes: Açoriano Oriental (`https://www.acorianooriental.pt/`) e RTP Açores (`https://acores.rtp.pt/`).

- Não há RSS à vista. O endereço `/feed/` da RTP Açores devolve a página normal.
- Antes de escrever o parser: **CONFIRMAR** o robots.txt e os termos de cada site. Se algum proibir, fica só um atalho para o jornal.
- Publica **apenas** título, nome do jornal, hora em que o job viu a notícia e link direto. Nada de fotografia, entrada, corpo ou resumo, nem gerado por IA.
- As páginas não mostram data fiável: usa `firstSeenAt` e escreve "visto há 2 h", nunca "publicado há 2 h".
- Associa a ilhas por nomes de ilhas, concelhos e freguesias no título. Sem correspondência, a notícia é regional. Atenção a "Horta", "Pico", "Flores", "Lagoa" e "Velas", que também são palavras comuns.
- No Açoriano Oriental, os links seguem `/noticia/<slug>-<id>`; usa o id para não duplicar.
- Máximo de 40 títulos guardados e 8 por página de ilha.

### 6.7 Mantidas à mão, em `content/`

- **Combustíveis** (`fuel.json`): preço máximo fixado por despacho mensal no Jornal Oficial da Região. O João atualiza uma vez por mês. O build avisa se `validFrom` não for do mês corrente e a página mostra "preço de <mês>".
- **Trilhos** (`trails.json`): percursos homologados, com código, nome, extensão, dificuldade, duração e link para a página oficial em `trails.visitazores.com`. Importação única. **CONFIRMAR** a licença nos metadados da IDEiA Açores. A página oficial consultada não mostrava se o trilho estava aberto; por isso o site diz "confirma o estado antes de sair".
- **Atalhos** (`shortcuts.json`): links para tudo o que ainda não se pode integrar (secção 8), por ilha.

## 7. O que cada fonte permite

Isto é uma restrição de implementação, não uma sugestão.

| Fonte | Permitido | Proibido |
| --- | --- | --- |
| IPMA | Mostrar dados num site sem fins lucrativos, com fonte citada e logótipo com link | Uso com fins lucrativos |
| Open-Meteo | Até 10 000 pedidos por dia num site sem anúncios nem subscrições | Publicidade ou subscrições no site |
| Jornais | Título, nome e link | Texto, fotografia, resumo |
| ANA (voos) | Link para a página | Reproduzir os dados ou embeber a página sem autorização |
| Viral Agenda | Usar a API com a chave que derem; link | Copiar conteúdos do site |
| SpotAzores | Nada sem autorização escrita, que os termos exigem até para links | Embeber, copiar ou retransmitir imagens |
| Azores What's On e Aerogare das Lajes | Link | Recolha automática: `azores.gov.pt` devolve 403 a servidores na cloud |

A página `/fontes` lista todas, com licença, link e o que se usa de cada uma.

## 8. Fontes à espera de autorização

Os pedidos são do João. Cada fonte tem um interruptor em `packages/core/src/features.ts`, desligado por omissão. Enquanto estiver desligada, aparece como atalho, exceto a SpotAzores, que não aparece. Não escrevas o adaptador antes de haver autorização, exceto o da Viral Agenda, que tem documentação pública.

| Interruptor | O que traz | Contacto |
| --- | --- | --- |
| `viralAgenda` | Eventos e cinema | viral@viralagenda.com |
| `whatsOn` | Eventos das nove ilhas | Turismo dos Açores |
| `flightsAna` | Voos de São Miguel, Santa Maria, Faial e Flores | ANA |
| `flightsLajes`, `flightsSata` | Voos da Terceira, Pico, São Jorge, Graciosa e Corvo | Aerogare das Lajes, SATA |
| `busTerceira` | 21 carreiras e alertas | info@mobiazores.pt |
| `busSaoMiguel` | Linhas, paragens e tempo real | AzoresBus |
| `ferries` | Barcos e cancelamentos | Atlânticoline |
| `webcams` | Câmaras das praias | geral@spotazores.com |
| `touradas` | Calendário da época | Câmaras de Angra e da Praia |
| `carnaval` | Danças e bailinhos | Associação Regional do Turismo |

### Viral API, já documentada

Documentação: https://www.viralagenda.com/pt/info/api

- Base `https://api.viralagenda.com/v1/pt`, guardada em configuração porque pode mudar.
- Cabeçalho `Authorization: <chave>`, **sem** `Bearer`. A chave fica em segredo no GitHub Actions e nunca chega ao browser.
- `GET /data` dá os ids de distritos, municípios e categorias. Procura os ids dos Açores e dos 19 concelhos.
- `GET /events?node=<id>&per_page=50&page=<n>`. Atenção: `page` é o **deslocamento de registos** (0, 50, 100…), não o número da página.
- `time_known: false` significa que só a data é real: não mostrar a hora.
- `start_time` vem na "hora local do país da conta", sem fuso. **CONFIRMAR** com um evento real de Angra se é a hora dos Açores ou a do continente.
- Os números podem vir como strings e os campos opcionais como `null`.
- Para manter a cópia certa: `GET /events?ids=…` com até 50 ids. Retira os que vierem em `unavailable_ids` e marca os que tiverem `is_canceled: "1"`.
- O acesso *light* dá menos campos. Cada evento liga sempre ao respetivo `viral_url`.

### Webcams da Windy

Há uma API gratuita com player para embeber, mas o player gratuito pode mostrar publicidade e os endereços das imagens expiram ao fim de 15 minutos. Fica **fora** até o João decidir.

## 9. O mapa de entrada

É a peça que distingue o site. Tem de ser bonito e tem de informar.

### Composição

Não está à escala. À escala real, num telemóvel com 390 px de largura, o Corvo teria 3 a 5 px. Aproxima os três grupos, aumenta as ilhas pequenas e escreve no rodapé do mapa: "As distâncias e os tamanhos não estão à escala."

Posições de partida em ecrã vertical, em percentagem do mapa (centro da ilha). Ajusta a olho:

| Ilha | x | y | Largura mínima |
| --- | --- | --- | --- |
| Corvo | 20 | 8 | 64 px |
| Flores | 18 | 19 | 84 px |
| Graciosa | 52 | 30 | 84 px |
| Terceira | 80 | 40 | 120 px |
| São Jorge | 50 | 43 | 140 px |
| Faial | 16 | 47 | 90 px |
| Pico | 40 | 54 | 130 px |
| São Miguel | 62 | 74 | 190 px |
| Santa Maria | 80 | 90 | 90 px |

Em ecrã largo, usa uma composição própria, mais próxima da geografia, não a vertical esticada. A orientação de cada ilha é a real, com o norte para cima.

### Imagens das ilhas

`tools/render-islands` gera nove imagens com fundo transparente:

1. **Relevo:** Copernicus DEM GLO-30, licença gratuita com atribuição. Quadrículas calculadas, a confirmar no download: `N36_W026`, `N37_W026`, `N38_W028`, `N38_W029`, `N39_W028`, `N39_W029`, `N39_W032`.
2. **Cor:** Sentinel-2 cloudless de **2016**, da EOX, CC BY 4.0. As versões de 2018 a 2023 são CC BY-NC-SA e obrigariam a publicar as imagens com a mesma licença. Se a de 2016 ficar feia, mostra as duas ao João antes de trocar.
3. Sombreado com luz de noroeste, recorte pela linha de costa e uma orla de água clara de poucos píxeis.
4. Saída em AVIF e WebP, em três larguras. As nove imagens, em telemóvel, não passam de **600 KB no total**.

Não uses 3D em tempo real no browser. As imagens são estáticas; o movimento vem das camadas por cima.

### Camadas vivas

| O que se vê | Dado | Regra |
| --- | --- | --- |
| Nuvens sobre a ilha | `cloud` | Opacidade proporcional |
| Chuva | `rain` | Só acima de 0,1 mm |
| Vento | `wind`, `windDirDeg` | Traços na direção real, velocidade proporcional |
| Orla do mar | `waveHeight`, a costa pior | Mais larga e agitada com mais ondulação |
| Cor do oceano | nascer e pôr do sol | Dia, fim de tarde, noite |
| Marca de aviso | `warnings` | Ícone, cor e texto; nunca só cor |
| Anel no mar | sismo nas últimas 24 h com magnitude ≥ 3 | No epicentro aproximado |

Junto a cada ilha: nome, temperatura e, se houver, o aviso. Mais nada.

### Interação

- A ilha inteira é um link normal para `/<ilha>`, com alvo mínimo de 48 × 48 px.
- Ao tocar, a câmara aproxima-se da ilha e a página abre, em 500 ms no máximo. Usa a View Transitions API, com navegação normal quando não existir.
- "A minha ilha" guarda-se em `localStorage` e aparece como atalho no topo. Nunca redirecionar sozinho.
- `prefers-reduced-motion`: sem partículas nem aproximação, com os mesmos dados.
- Sem JavaScript: as nove ilhas continuam visíveis e clicáveis.
- Teclado e leitor de ecrã: uma lista ordenada das ilhas, com o estado em texto. Exemplo: "Terceira, 17 graus, chuva fraca, aviso amarelo de vento".
- As partículas param quando o separador está escondido ou o mapa sai do ecrã.

## 10. Páginas

**`/`** Mapa, faixa de avisos se os houver, cinco títulos regionais, preço dos combustíveis.

**`/<ilha>`**, por esta ordem:

1. Nome, frase do dia construída por regras (não por IA) e avisos.
2. Agora: temperatura, vento, chuva, nascer e pôr do sol.
3. Próximos cinco dias.
4. Mar: ondulação a norte e a sul, temperatura da água, marés.
5. Notícias da ilha.
6. Mexer-se: autocarros, barcos, voos, como atalhos enquanto não houver autorização.
7. Trilhos.
8. Sismos perto da ilha nos últimos 7 dias.
9. Útil: Linha 1400 para farmácias (**CONFIRMAR** a cobertura nos Açores), Proteção Civil, CIVISA, câmara municipal.

Um bloco sem conteúdo naquela ilha desaparece; não fica vazio. O Corvo, por exemplo, não tem carreira de autocarro.

**`/avisos`** Todos os avisos ativos, por grupo.
**`/sismos`** Lista e mapa simples dos últimos 30 dias.
**`/fontes`** Fontes, licenças e atribuições.
**`/sobre`** O que é, quem faz, contacto, "não é um site oficial".
**`/estado`** Última recolha de cada job, em linguagem normal.

## 11. Design

**Ideia:** a janela do avião a chegar às ilhas. O mar ocupa o ecrã, as ilhas são a única coisa com cor e os dados pousam por cima como numa carta náutica.

- **Fundo do mar:** `#0B2530` à noite, com variantes de dia e fim de tarde. Texto `#F6F3EC`, texto secundário `#A9BBC2`. Os dois passam o nível AA sobre `#0B2530`.
- **Cor de cada ilha:** a tradicional, usada em detalhes e nunca em texto corrido.

| Ilha | Cor | Valor de partida |
| --- | --- | --- |
| Santa Maria | amarela | `#F2C230` |
| São Miguel | verde | `#5DB56A` |
| Terceira | lilás | `#B79AE8` |
| Graciosa | branca | `#F4F1EA` |
| São Jorge | castanha | `#C08A5E` |
| Pico | cinzenta | `#9AA5AD` |
| Faial | azul | `#6BA5EA` |
| Flores | rosa | `#F08FB4` |
| Corvo | preta | `#2B2F33`, sempre com contorno claro, porque quase desaparece sobre o mar |

Estas cores só têm contraste suficiente sobre fundo escuro. Em fundo claro, usa-as como mancha, não como linha fina nem texto. As cores dos avisos (amarelo, laranja, vermelho) ficam reservadas aos avisos e têm sempre ícone e palavra: o amarelo de Santa Maria não se pode confundir com um aviso amarelo.

- **Tipografia:** duas famílias, alojadas no próprio site. Uma sem serifa com carácter para nomes e números, com algarismos tabulares; uma serifada itálica para nomes de mar e canais, como nas cartas náuticas. Propõe dois pares ao João na fase 2.
- **Evitar:** cartões todos iguais em grelha, gradientes roxos, emojis como ícones, fotografias de banco de imagens, hortênsias por todo o lado.
- **Texto:** português de Portugal, tratamento por tu, frases curtas. "Sem avisos para a Terceira", não "Não existem alertas meteorológicos ativos de momento".

### Estados obrigatórios em cada bloco

| Estado | O que se vê |
| --- | --- |
| Atual | Dados, fonte, "há 12 min" |
| Antigo | Dados esbatidos e "dados das 09:30, pode ter mudado" |
| Sem dados | "Não conseguimos ler o IPMA. Vê em ipma.pt", com link |

Nos avisos, "não conseguimos ler" e "sem avisos" são ecrãs diferentes. Um teste automático tem de garantir isto.

## 12. Qualidade

- **Desempenho**, em telemóvel médio com 4G: LCP abaixo de 2,5 s e menos de 150 KB de JavaScript comprimido na página inicial. As páginas de ilha funcionam sem JavaScript, exceto a atualização dos dados.
- **Acessibilidade:** WCAG 2.2 AA, verificada com axe e à mão com teclado.
- **Testes dos adaptadores:** cada `parse.ts` corre contra respostas reais guardadas em `fixtures/`, incluindo uma vazia, uma com campos a `null` e uma com HTML no lugar de JSON.
- **Teste de ponta a ponta:** com todas as fontes em baixo, o site abre, mostra as nove ilhas e diz o que falta.
- **Privacidade:** sem cookies e sem analytics que os use. O `localStorage` guarda só "a minha ilha".
- **Segurança:** títulos e textos de fontes externas são sempre texto, nunca HTML. URLs externos só `https` e só de domínios previstos. Segredos apenas nos secrets do GitHub.
- **PWA:** instalável; sem rede, mostra a última página vista, com a hora dos dados.

## 13. Fases

Cada fase acaba com testes a passar, um deploy de pré-visualização e uma paragem para o João rever.

**Fase 0. Base.** Repositório, CI, deploy vazio, `islands.ts`, schemas. Resolver todos os CONFIRMAR das secções 2, 5 e 6.
*Pronto quando:* `docs/confirmacoes.md` tem resposta datada para cada um.

**Fase 1. Dados.** Jobs do IPMA e do Open-Meteo a publicar JSON, `status.json` e página `/estado`.
*Pronto quando:* correram 48 h seguidas e desligar uma fonte não afeta as outras.

**Fase 2. Mapa.** Imagens das ilhas, composição vertical e horizontal, camadas vivas, transição.
*Pronto quando:* funciona num telemóvel real, cumpre os limites de peso e o João aprovou o aspeto. É a fase com mais idas e voltas: mostra uma ilha acabada antes de fazer as nove.

**Fase 3. Página da ilha.** Blocos 1 a 4 e 8, avisos, sismos.
*Pronto quando:* a Terceira e o Corvo estão completos e nenhum bloco vazio aparece.

**Fase 4. Conteúdo.** Notícias, combustíveis, trilhos, atalhos, `/fontes` e `/sobre`.
*Pronto quando:* cada fonte tem a atribuição exigida e o João validou os atalhos das nove ilhas.

**Fase 5. Lançamento.** Domínio, PWA, metadados de partilha, auditoria de acessibilidade e desempenho.
*Pronto quando:* os limites da secção 12 passam em produção.

**Fase 6. Fontes autorizadas.** Um interruptor de cada vez, à medida que chegarem as respostas. A primeira a preparar é a Viral Agenda.

## 14. Decisões que são do João

Não avances com estas sem resposta. Regista-as em `docs/decisoes.md`.

1. Nome e domínio.
2. Repositório público, condição para as Actions gratuitas ilimitadas.
3. Email de contacto do site e do User-Agent.
4. R2 ou KV, consoante o que se confirmar sobre o método de pagamento.
5. Webcams da Windy, sabendo que o player pode mostrar publicidade.
6. Email ao IPMA (webmaster@ipma.pt) a descrever o projeto, como o IPMA pede.

## 15. Para copiar para o `CLAUDE.md`

```md
# Açores Digital
Site público, gratuito e sem anúncios com o dia a dia das nove ilhas. Spec: ACORES_DIGITAL_SPEC.md

- Trabalha por fases e para no fim de cada uma.
- CONFIRMAR = verificar na fonte real antes de escrever código. Registar em docs/confirmacoes.md.
- O browser nunca chama fontes externas; lê só o nosso JSON.
- Um job que falha mantém a última versão boa. Nunca publicar dados que não passem no Zod.
- "Sem dados" e "sem avisos" são estados diferentes. Sempre.
- Notícias: só título, jornal e link.
- Voos, eventos e câmaras: só com autorização e o interruptor ligado.
- 403, CAPTCHA ou robots.txt a proibir: parar e registar, não contornar.
- Horas guardadas em UTC, mostradas em Atlantic/Azores.
- Interface em português de Portugal, por tu.
```

# Decisões do João

| # | Decisão | Estado |
| --- | --- | --- |
| 1 | Nome e domínio | **Na Ilha**, nailha.pt (2026-12-25). O João compra o domínio quando o site estiver perto de produção |
| 2 | Repositório público | Sim (2026-12-25) |
| 3 | Email de contacto do site e do User-Agent | Decidido (2026-12-25). Não fica no código: é a variável `CONTACT_EMAIL`, definida pelo João |
| 4 | R2 ou KV | R2 (2026-12-25). Ativar só antes de ir para produção |
| 5 | Webcams da Windy | Por decidir |
| 6 | Email ao IPMA | Por enviar |
| 7 | Marés: retirar, ou pedir dados ao Instituto Hidrográfico | Pedir dados (2026-12-25); até lá, desligadas |
| 8 | Notícias: pedir autorização ao Açoriano Oriental e à RTP | Pedir (2026-12-25); até lá, só atalhos |
| 9 | Aspeto da Terceira, antes de fazer as nove | Aprovado (2026-12-25) |
| 10 | Letra: Archivo com Libre Caslon, ou Schibsted Grotesk com Newsreader | Schibsted Grotesk com Newsreader (2026-12-25) |
| 11 | Âmbito | Tudo sobre o arquipélago, não só o tempo. As praias passam a ser uma peça central (2026-12-25) |

## Notas do agente

- **Nuvens da imagem de satélite:** o mosaico de 2016 trazia nuvens fixas no interior da Terceira (7% da ilha). No mapa, nuvem significa tempo real, por isso foram retiradas acima dos 220 m e preenchidas com a cor do terreno à volta. A página di-lo no crédito.
- **React:** a spec previa-o para o mapa. O mapa é HTML com links normais e um script pequeno; o React só acrescentava peso.

## Painel da ilha, régua das horas e detalhe (2026-12-25)

- **Corte da ilha.** O painel abre com a silhueta real vista de oeste, em seis fatias do relevo Copernicus (`tools/render-islands/cortes.py`). Assim o mar do norte e o do sul ficam cada um do seu lado, com a sua ondulação. Altura e ondas são exageradas, e a página di-lo.
- **Régua das horas.** Um cursor para as próximas 24 horas, no mapa e no painel, com o mesmo estado. Fonte nova `openmeteo-hours`: um pedido de 3 em 3 horas, dez variáveis. Na hora atual conta o valor de `now.json`; nas outras, a previsão.
- **Uma hora futura não envelhece os dados.** `warningsFor` recebe a hora a mostrar à parte da hora atual. Para a frente diz "sem avisos emitidos para esta hora".
- **Sem nuvens por freguesia.** Testado sobre a Terceira: o Open-Meteo tem ali quatro células. O Noctua usa a mesma fonte, arredondada a 0,1°. Mostrar mais pormenor seria inventá-lo.
- **Detalhe ao aproximar.** Uma fotografia por ilha até 4096 px (48 a 428 KB), só descarregada quando o zoom a pede. O satélite tem 10 m por píxel; mais do que isto exige outra fonte.

## Praias, oceano e noite (2026-12-25)

- **Só praias da lista oficial.** A primeira versão usava 107 nomes do OpenStreetMap: faltavam praias oficiais, sobravam nomes sem confirmação e nove tinham nome posto por nós, a partir do lugar. Agora são as 88 águas balneares de 2026, com nome, ilha, concelho e época do Jornal Oficial. Um teste falha se alguma deixar de bater certo.
- **Onde fica cada uma.** O código liga a lista à coordenada da APA. Como muitas dessas estão arredondadas, o ponto vem do OpenStreetMap quando o local é o mesmo, escolhido à mão e visto na fotografia. Cinco ficam marcadas como aproximadas, na ficha e em `praias-por-confirmar.md`.
- **Ondulação que chega.** Cálculo nosso: a altura ao largo, descontada da terra que tapa a direção de onde vem (relevo Copernicus, 36 direções, até 20 km). Não conta com rebentação, correntes nem marés. A página di-lo e nunca diz se é seguro nadar.
- **Cor dos pontos.** Azul-claro cheio quer dizer mais ondulação. Verde, amarelo e vermelho ficam reservados para as bandeiras.
- **Oceano, nuvens, chuva e vento** cobrem o mapa todo. Entre ilhas os valores são interpolados, e o crédito di-lo. O céu abre um pouco por cima da terra e fica por baixo dos nomes. O detalhe baixa sozinho em aparelhos lentos.
- **Noite.** Luzes da NASA Black Marble de 2016. São Jorge e Corvo quase não têm luz porque o satélite quase não a regista.

## Ficha da praia mais clara (2026-12-26)

- **A roda saiu.** O João não percebeu o que era, e tinha razão: mostrava direções sem as dizer. No lugar dela, o mapa tem ondas a avançar para a praia e etiquetas por extenso ("As ondas vêm daqui"). A ficha abre com as ondas desenhadas ao lado de uma pessoa de 1,70 m, à mesma escala.
- **Palavras de todos os dias.** "Ondas grandes, mais altas do que uma pessoa" em vez de "ondulação forte". Os limites não mudaram: 0,4 m, 1 m e 2 m. A nota diz que ao rebentar podem ser bem maiores.
- **Lista por grupos.** O título de cada grupo leva o mesmo ponto do mapa e serve de legenda.
- **Força do vento** pelas classes do IPMA: fraco, moderado, forte, muito forte.

## Participação (2026-12-26)

- **Feita, mas desligada.** Só aparece quando `PUBLIC_RELATOS_URL` tiver endereço. Falta a conta Cloudflare do João: ver `ligar-participacao.md`.
- **Quatro perguntas com respostas fechadas:** caravelas, bandeira, mar e gente. Sem texto livre nem fotografias, não há o que moderar.
- **Prazos:** caravelas 6 horas, bandeira e mar 3, gente 2. Mostra sempre quantas pessoas e a hora. Respostas contrárias aparecem todas, a de maior cuidado primeiro.
- **Dados pessoais.** Não se guarda o IP nem a localização. Guardam-se dois códigos cifrados com um segredo (um da pessoa em cada praia, outro da ligação), apagados com a resposta ao fim de 24 a 25 horas. Continuam a ser dados pseudonimizados: antes de abrir ao público falta uma página de privacidade.
- **Contra abusos:** três pessoas por ligação em cada pergunta e 40 respostas por hora. Não é um só porque nas redes móveis muita gente partilha a mesma ligação. Alguém com vários acessos à internet ainda pode mentir.
- **Sem verificação da Cloudflare (Turnstile).** É gratuita, mas obrigava o browser a carregar um script de fora. Fica como próximo passo se houver abuso.

## Trilhos e privacidade (2026-12-26)

- **102 trilhos** homologados: 95 percursos e 7 Grandes Rotas. Nome, código e página do Turismo dos Açores; traçado da Direção Regional do Turismo. Um teste falha se algum deixar de bater certo.
- **Nunca "aberto".** O site diz "não está na lista oficial de trilhos fechados". Se não conseguir ler a lista, di-lo.
- **"Dá tempo?"** Junta a hora de saída, o tempo médio oficial e o pôr do sol, e diz que tempo se apanha pelo caminho. Um trilho fechado não mostra isto.
- **Perfil** calculado com o relevo Copernicus, com 30 m por ponto. Altitudes arredondadas a 10 m.
- **Página de privacidade** feita. A parte da participação só aparece quando ela estiver ligada.

## Viajar (2026-12-26)

- **Voos, barcos e autocarros sem horários**, por falta de autorização. O site mostra o que é livre (linhas, duração, época, aeroportos, paragens) e liga à página certa de cada empresa.
- **"O barco sai?" "Não sabemos."** A ficha mostra ondas e vento, nunca adivinha cancelamentos.
- **Ondas da travessia:** o mar aberto das duas ilhas, porque a grelha de 8 km não descreve os canais. A ficha di-lo.
- **Traçado das linhas:** parte do real e é esticado para caber no mapa composto, que não está à escala. Quem mudar `mapa.ts` tem de correr `viagens.py`; um teste avisa.
- **Paragens:** "o mapa mostra N", nunca "há N". Nas praias e nos trilhos aparece a que estiver a menos de 1,5 km.

## Festas (2026-12-26)

- **Data certa só quando é fixa ou se conta a partir da Páscoa.** As outras aparecem com "data por marcar" e a altura em que costumam ser. Nunca contam para "Hoje" nem entram no ficheiro de calendário.
- **Sem recolha automática:** as regras estão em `packages/core/src/calendar.ts` e servem para qualquer ano.
- **Agenda de concertos, teatro e cinema:** só ligação, até haver chave da Viral Agenda.
- **Separadores:** "Tempo e mar" passou a "Tempo", para os cinco caberem numa linha no telemóvel.

## Telefones, combustíveis, Fontes e Sobre (2026-12-26)

- **Páginas próprias, sem JavaScript obrigatório:** `/util`, `/util/<ilha>`, `/fontes` e `/sobre`. Um sexto separador não cabia no telemóvel. Há ligação no topo do mapa e ao fundo do painel de cada ilha.
- **112 primeiro**, em grande. Cada número é uma ligação que marca.
- **Número com fontes em desacordo não aparece.** No lugar dos Bombeiros de Santa Maria, o site manda ligar 112.
- **Farmácia de serviço:** não há lista pública. Encaminhamos para a Linha de Saúde Açores.
- **Combustíveis em `content/combustiveis.json`, escritos por um formulário do GitHub.** O programa recusa preços sem sentido, meses errados e mudanças acima de 25%. O ficheiro pode ter o mês atual e o seguinte, e a página escolhe pela data. Um produto que fique para trás diz de que mês é o preço.
- **`/sobre` não diz quem faz o site** até o João decidir. O contacto aparece quando `PUBLIC_CONTACTO` tiver um email.

## Ronda gráfica (2026-12-26)

- **Mar novo.** Nove vagas somadas, com o rumo e a altura da ondulação e a força do vento reais. Calmo, vento e temporal distinguem-se à vista. Substitui a textura em blocos.
- **Lagoas com cor de água.** O satélite dava-lhes a cor da erva. Os contornos vêm do OpenStreetMap (`tools/render-islands/lagoas.py`) e a cor é escolhida por nós: verde na Lagoa Verde, azul nas outras. As fontes dizem-no.
- **Subidas na lista dos trilhos.** Todas na mesma escala dentro da ilha, para se compararem. As Grandes Rotas não contam para a escala.
- **Lista das praias:** cada uma diz se é areia, piscina de mar ou zona balnear, e cada grupo tem uma linha de mar mais ou menos agitada.
- **"Privacidade" e "De quando são os dados"** passaram a ter o aspeto das páginas novas.
- **Ilhas refeitas com fotografia aérea.** O satélite tinha 10 m por ponto. A nova tem 10 cm, e publicamos três níveis: a ilha inteira, quadrados de 3 m por ponto que só se descarregam quando estão à vista, e um recorte de 80 cm por praia. A luz e a cor são calculadas da mesma forma nos três (`tools/render-islands/revelar.py`), para não haver saltos.
- **Quem tem a poupança de dados ligada** fica com a imagem da ilha e não descarrega os quadrados.
- **O mar junto à costa é o da fotografia**, e desfaz-se no mar animado.
- **Mergulho nas praias mais perto:** quilómetro e meio de costa em vez de quatro.
- **Sismos sentidos à parte dos sismos registados.** A força diz-se por palavras ("Fraco a moderado"), com o grau mais alto a contar para as barras.
- **O mundo do mapa é desenhado 8 vezes maior, não mais.** Com 32 vezes, o Chrome desfocava a fotografia nalguns tamanhos, sem erro nenhum. O filtro neutro `brightness(1)` nas fotografias evita o mesmo a 8 vezes; um teste mede a nitidez das nove ilhas.
- **O arraial do separador Festas é um desenho igual em todas as ilhas.** Não mostra uma igreja nem uma festa em concreto. Os foguetes abrem de 2,6 em 2,6 segundos, sem piscar depressa, e param para quem pede menos movimento.
- **Telemóvel, a pensar em quem vê pior (2026-12-26).** Texto de 15 píxeis ou mais, com 14 só nas marcas do gráfico, e alvos de toque de 44 píxeis. Numa rede de 400 kbit/s, o tempo e os avisos carregam antes das fotografias, e a página de uma ilha não descarrega as outras oito.

## Onde se está bem, telemóvel sem rede, touradas, avisos e inglês (2026-12-26)

- **"Onde se está bem agora?" não dá notas às ilhas.** Diz por palavras onde está seco e onde o mar está mais calmo, com as regras em `packages/core/src/onde.ts`. Nunca sugere uma praia ou um trilho com aviso laranja ou vermelho, nem diz que é seguro.
- **Sem rede:** o telemóvel guarda as páginas de texto, o mapa, as fotografias pequenas e os últimos dados. A fotografia ao pormenor só com rede. Uma faixa amarela diz de que horas são os dados.
- **Dados velhos sem rede:** ao fim de 6 horas o tempo de "agora" vem da previsão guardada, e uma lista de avisos vazia com mais de 12 horas passa a "não conseguimos ler", nunca a "sem avisos".
- **Touradas à corda, só na Terceira.** Por agora: a época, os sinais e as ligações às câmaras. A recolha das datas da Praia da Vitória está pronta e desligada em `features.touradas`, à espera de autorização.
- **Avisos no telemóvel:** prontos e escondidos até haver conta na Cloudflare (`ligar-avisos.md`). O toque vai vazio e a mensagem escreve-se no telemóvel, por isso a Google e a Apple não sabem o que cada pessoa segue.
- **Inglês em `/en`, com as mesmas páginas.** Cada frase tem as duas línguas lado a lado no código (`tr` nos programas, `t` nas páginas). `apps/site/ingles.mjs` cria os endereços. Um teste percorre as páginas em inglês à procura de português esquecido.
- **Ninguém é mudado de língua à força.** A ligação "English" ou "Português" fica na mesma página.
- **O que não traduzimos:** nomes de sítios, de trilhos e de serviços, e o texto escrito pelo IPMA e pelo CIVISA, marcados como português para os leitores de ecrã. O ficheiro de calendário é só em português.

## Hoje na minha ilha (2026-12-27)

- **Uma página por ilha em `/hoje/<ilha>`**, em letra grande, com atalhos no topo. Só se atualiza quando se volta a ela, para nada mudar debaixo dos dedos.
- **"Está destapado?" só responde para agora.** A previsão para mais tarde foi comparada com um ano de medições e falhou (números em `confirmacoes.md`). Compara-se a altura das nuvens medida no aeroporto com a altitude do miradouro. A medição vale duas horas; depois disso dizemos que não sabemos.
- **Não medimos o erro nas serras.** Só há medições nos aeroportos. A página diz que é uma estimativa e que as serras costumam ter mais nuvens.
- **O cartão é desenhado no telemóvel**, com a hora, porque anda de mão em mão e fica velho. Se os avisos não se conseguirem ler, o cartão manda ver em ipma.pt.
- **Horários dos parques:** o que a fonte não diz aparece como "por confirmar", nunca como aberto.
- **Farmácia de serviço:** só a ligação para a página de cada concelho, até haver autorização.
- **A lua é calculada por nós** e conferida nos testes com a tabela da International Meteor Organization.

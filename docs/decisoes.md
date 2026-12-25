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

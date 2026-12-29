# Recolha e revisão no Na Ilha

O [Worker na-ilha-recolha](../packages/jobs/src/cron.ts) corre na Cloudflare mesmo com o site sem visitas, o computador desligado e o GitHub indisponível. Lê e grava no bucket privado `acores-dados` através da ligação `DADOS`. Não tem endereço HTTP público. O navegador só obtém ficheiros do próprio site.

## Dados do dia

O [Cron Trigger](https://developers.cloudflare.com/workers/configuration/cron-triggers/) acorda de cinco em cinco minutos em UTC. Consulta o estado e só contacta as fontes que estiverem na altura, com um minuto de tolerância para a duração da ronda anterior. As [frequências](../packages/core/src/jobs.ts) são objetivos, sujeitos à disponibilidade das fontes.

| Intervalo | Recolhas |
|---|---|
| 30 minutos | Avisos meteorológicos, sismos, sismos sentidos, tempo atual e nuvens nos aeroportos |
| 3 horas | Previsão horária e previsão diária |
| 6 horas | Estado do mar e trilhos fechados |

- [Dados](https://github.com/ratzPereira/acores-digital/actions/workflows/dados.yml) tem quatro oportunidades por hora, depois de publicações bem-sucedidas e por pedido manual. Sem trabalho pendente, verifica os alertas sem ocupar a reserva do cron ou alterar a hora da última recolha. Não se pode contar com a pontualidade de cada evento do GitHub.
- A [função do Pages](../apps/site/functions/dados/%5Bfile%5D.js) responde com a última versão válida. No domínio de produção, se o ficheiro pedido tiver pelo menos 40 minutos, a função verifica em segundo plano se a última ronda também tem pelo menos 40 minutos e se existe trabalho pendente. Um pedido novo poderá já ver o resultado. Sem acessos, esta recuperação não corre. Uma visita a uma página que não pede dados também não a ativa.
- As três vias partilham uma reserva de 10 minutos em `_recolha.json` com escrita condicional no R2. Esse objeto é privado. Um processo interrompido não prende o seguinte de forma permanente. Os coletores do Pages têm um limite de 22 segundos por fonte dentro do [limite de execução em segundo plano da Cloudflare](https://developers.cloudflare.com/workers/runtime-apis/context/).
- [Estado público](https://na-ilha.pages.dev/estado/) e [JSON de diagnóstico](https://na-ilha.pages.dev/dados/status.json). A hora da ronda não prova a atualidade de cada fonte. Ver também `lastSuccessAt` e `consecutiveFailures`. O cabeçalho `X-Dados-Antigos: 1` assinala uma ronda com mais de uma hora ou um ficheiro fora da validade. O estado sem dados deve ser distinguido de uma lista de avisos validamente vazia.
- Uma recusa HTTP 401/403 ou um desafio reconhecido suspende a fonte nas próximas rondas automáticas. A tarefa do GitHub sinaliza uma suspensão ou três falhas consecutivas nos [alertas de fonte](https://github.com/ratzPereira/acores-digital/issues?q=is%3Aissue%20label%3Afonte-em-baixo). Validar os termos e resolver a recusa antes de qualquer reativação. Quando existir autorização, executar a recolha específica no ambiente seguro do servidor com os mesmos segredos do R2. Uma execução válida remove a suspensão.
- Para parar as três vias, publicar o Worker com `"triggers": { "crons": [] }`, desligar `DADOS_ATIVOS` no GitHub e definir `RECUPERAR_DADOS` como `"false"` no [Wrangler do Pages](../apps/site/wrangler.jsonc) antes de publicar o site. Para mudar de domínio, rever a condição do nome de produção na função.
- [Combustíveis](combustiveis.md) continua num fluxo próprio. O Pages não tenta recolher preços nem executar um navegador.

## Revisões de dados estáveis

O [fluxo Revisão das fontes](https://github.com/ratzPereira/acores-digital/actions/workflows/revisao.yml) faz uma comparação, sem permissões para gravar no código nem publicar no site. Os relatórios JSON das verificações bem-sucedidas ficam nos artefactos da execução por 30 dias. Não têm escalas de farmácias nem chaves. Há uma tarefa por assunto nos [avisos de revisão](https://github.com/ratzPereira/acores-digital/issues?q=is%3Aissue%20label%3Arevisao). Uma suspensão interrompe novas consultas até a causa ser revista e o aviso de suspensão ser fechado. Falhas temporárias mantêm a próxima tentativa e a última publicação.

| Fonte | Quando | O que fica por decidir |
|---|---|---|
| Praias | Dia 7 de cada mês e à terça de abril a junho | Conferir o relatório com o anexo nacional e as retificações regionais. Rever novos códigos ou alterações a nomes, datas, pontos de acesso e a fonte de crédito antes da publicação. |
| Telefones | Dia 7 de cada mês | Confirmar cada divergência com a entidade. Dois números estão sustentados por fontes alternativas documentadas. Se a PSP demorar, o campo `pending` distingue as esquadras por reconfirmar. |
| Chuvas de estrelas | Dia 7 de novembro, dezembro e janeiro | A tabela 5 da IMO gera sete propostas para o próximo ano a partir de novembro. Rever datas na hora dos Açores e valores teóricos antes de ajustar o calendário. |

A época apresentada em português e inglês vem de [epoca.json](../apps/site/src/data/epoca.json). Atualizar conjuntamente com as datas dos locais e o inventário de referência. Os testes de 2026 preservam uma fotografia dessa edição. O número de praias pode mudar de ano para ano.

## Como verificar localmente

Com as dependências do projeto, Chrome e Python com PyMuPDF 1.27.2.2 instalados, os comandos seguintes produzem relatórios locais. Não definir credenciais do GitHub no ambiente de teste. Consultar o registo de suspensões antes das consultas externas.

```sh
node packages/jobs/src/revisao/run.ts praias
node packages/jobs/src/revisao/run.ts contactos
node packages/jobs/src/revisao/run.ts ceu
pnpm typecheck
pnpm test
```

O [piloto das farmácias](../packages/jobs/src/revisao/piloto.ts) funciona à parte, sem rede e só sobre as amostras locais. Executar `node packages/jobs/src/revisao/piloto.ts` na máquina onde foram verificadas as 19 páginas. A pasta de amostras não é publicada. O piloto não converte dias sem mês, ano e fuso inequívocos em turnos atuais. Verificar essas condições, trocas e cobertura antes de pensar numa integração.

## Verificar o cron sem visitar o site

Executar com o Wrangler autenticado e acesso ao bucket. O primeiro ficheiro indica a última execução terminada, mesmo sem fontes para atualizar ou com reserva ocupada. O segundo preserva a última execução em que houve recolha. O campo `failed` lista falhas dessa ronda. Os dois registos são privados. Conferir também o estado de cada fonte em `status.json`.

```sh
pnpm dlx wrangler@4.177.0 r2 object get acores-dados/_cron.json --remote --pipe
pnpm dlx wrangler@4.177.0 r2 object get acores-dados/_cron-ronda.json --remote --pipe
```

O deploy automático do site publica o Pages. Ao alterar o Worker, os coletores ou o código que partilham, publicar também o Worker a partir da raiz do projeto com autorização de escrita de scripts. Ver [configuração](../packages/jobs/wrangler.jsonc).

```sh
pnpm dlx wrangler@4.177.0 deploy --config packages/jobs/wrangler.jsonc --minify
```

Alterações ao cron podem demorar até 15 minutos a propagar. Se os registos deixarem de avançar, consultar os eventos agendados e os erros do Worker. Os combustíveis e as revisões têm fluxos próprios no GitHub e não dependem de visitas.

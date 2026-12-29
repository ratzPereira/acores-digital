# Recolha e revisão no Na Ilha

O servidor do Na Ilha usa GitHub Actions, funções do Cloudflare Pages e o bucket privado `acores-dados`. Não necessita de um processo permanente no computador do João nem de uma subscrição adicional. O navegador só obtém ficheiros do próprio site.

## Dados do dia

- [Dados](https://github.com/ratzPereira/acores-digital/actions/workflows/dados.yml) tem quatro oportunidades por hora, depois de publicações bem-sucedidas e por pedido manual. O programa decide se a fonte está na altura de ser consultada. Não se pode contar com a pontualidade de cada evento do GitHub.
- A [função do Pages](../apps/site/functions/dados/%5Bfile%5D.js) responde com a última versão válida. No domínio de produção, se o ficheiro pedido tiver pelo menos 40 minutos, a função verifica em segundo plano se a última ronda também tem pelo menos 40 minutos e se existe trabalho pendente. Um pedido novo poderá já ver o resultado. Sem acessos, esta recuperação não corre. Uma visita a uma página que não pede dados também não a ativa.
- Ambas as vias disputam uma reserva de 10 minutos em `_recolha.json` com escrita condicional no R2. Esse objeto é privado. Um processo interrompido não prende o seguinte de forma permanente. Os coletores do Pages têm um limite de 22 segundos por fonte dentro do [limite de execução em segundo plano da Cloudflare](https://developers.cloudflare.com/workers/runtime-apis/context/). Não é garantido que uma execução termine em caso de falha do serviço.
- [Estado público](https://na-ilha.pages.dev/estado/) e [JSON de diagnóstico](https://na-ilha.pages.dev/dados/status.json). A hora da ronda não prova a atualidade de cada fonte. Ver também `lastSuccessAt` e `consecutiveFailures`. O cabeçalho `X-Dados-Antigos: 1` assinala uma ronda com mais de uma hora ou um ficheiro fora da validade. O estado sem dados deve ser distinguido de uma lista de avisos validamente vazia.
- Uma recusa HTTP 401/403 ou um desafio reconhecido suspende a fonte nas próximas rondas automáticas. A tarefa do GitHub sinaliza uma suspensão ou três falhas consecutivas nos [alertas de fonte](https://github.com/ratzPereira/acores-digital/issues?q=is%3Aissue%20label%3Afonte-em-baixo). Validar os termos e resolver a recusa antes de qualquer reativação. Quando existir autorização, executar a recolha específica no ambiente seguro do servidor com os mesmos segredos do R2. Uma execução válida remove a suspensão.
- Para parar a recolha em ambas as vias, desligar `DADOS_ATIVOS` no GitHub e definir `RECUPERAR_DADOS` como `"false"` no [Wrangler](../apps/site/wrangler.jsonc) antes de publicar. Para mudar de domínio, rever a condição do nome de produção na função.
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

## Quando faria sentido outro agendador

Se for preciso cumprir a periodicidade mesmo com zero visitas e falhas do GitHub, um segundo relógio independente acrescenta uma garantia que o Pages não oferece. Uma opção é um [Cron Job no Railway](https://docs.railway.com/cron-jobs). Nesse caso reutilizar o mesmo coletor e o bloqueio do R2, sem duplicar o backend. Configurar explicitamente o ambiente para falhar quando faltarem os segredos, com acesso restrito ao bucket. Não foi criado qualquer serviço no Railway.

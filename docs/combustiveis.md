# Preços máximos nas nove ilhas

O fluxo [Combustíveis](https://github.com/ratzPereira/acores-digital/actions/workflows/combustiveis.yml) consulta a [pesquisa pública do Diário da República](https://diariodarepublica.pt/dr/home) no servidor. A pesquisa direta do Jornal Oficial recusou o acesso automático e continua parada. O Diário da República tem a sua própria publicação dos atos açorianos. Pode demorar a indexá-los. A app só recebe os dados validados no projeto.

## Rotina mensal

- Na última semana do mês, a tarefa procura os preços que entram em vigor no dia 1 seguinte. Dá prioridade a valores em falta no mês atual. O cron tenta executar ao minuto 23 de cada hora de dia 22 a 4 e uma vez por dia nos restantes dias. O GitHub pode atrasar ou omitir uma execução. Quando o conjunto está completo não há pedidos ao Diário da República.
- A pesquisa usa a frase «preços máximos de venda ao público» e ordena os atos por data decrescente. Lê dois despachos normativos da I série do Jornal Oficial dos Açores, publicados no mesmo número, para a mesma data de entrada em vigor. Distingue os dois tipos de garrafa e exige que os dois preços da pesca coincidam.
- A validação exige seis valores com as unidades corretas e três casas decimais. Um desvio superior a 25%, uma divergência com um valor confirmado, uma ambiguidade ou uma mudança de formato interrompe a atualização. Mantém-se o último conjunto válido.
- Se houver dados novos, o fluxo testa e grava apenas `content/combustiveis.json` na main. Pede explicitamente o Deploy, que executa a CI antes do Pages. Um pedido de publicação interrompido pode ser retomado na ronda seguinte se o commit de preços continuar no topo da main.
- Os valores ficam visíveis antecipadamente com a respetiva data. A mudança faz-se à meia-noite dos Açores. A publicação antecipada precisa de uma nova visita ou atualização da página para chegar a um dispositivo que ainda tenha a versão anterior.

## Recuperação

Para testar, escolhe **Run workflow** na main, deixa o formulário vazio e marca **Só verificar**. Sem essa opção, uma execução com o formulário vazio faz a recolha normal. Para uma correção manual, indica o mês, a ligação oficial e os campos verificados.

Quando o mês já começou e faltam os despachos, o GitHub assinala a falha e abre um único lembrete para o mês. Consulta o registo antes de intervir. Uma recusa de acesso, um desafio humano ou uma restrição no robots.txt suspendem o fluxo. Só o reatives depois de confirmar que a consulta é permitida. Não uses notícias ou estimativas no formulário.

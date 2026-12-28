# Na Ilha

O dia a dia das nove ilhas dos Açores, num site gratuito e sem publicidade. Não é um site oficial.

Precisas de Node 24 e pnpm.

```sh
pnpm install
node packages/jobs/src/run.ts --tempo-local   # só as fontes de tempo e mar que precisam de atualização
pnpm --filter @acores/site dev
```

Em desenvolvimento, sem `PUBLIC_DADOS_URL`, o servidor verifica ao arrancar e a cada 30 minutos se precisa de atualizar o tempo, o mar, a previsão diária e os avisos. Guarda os dados em `apps/site/public/dados`. A versão publicada depende da [recolha no R2](docs/configurar-r2.md).

Verificar: `pnpm typecheck`, `pnpm test`, `pnpm --filter @acores/site check` e `pnpm e2e` (depois de um build).

- [Especificação](ACORES_DIGITAL_SPEC.md)
- [Confirmações nas fontes](docs/confirmacoes.md)
- [Decisões](docs/decisoes.md)
- [Ligar a recolha de dados](docs/configurar-r2.md)

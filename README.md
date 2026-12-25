# Açores Digital (nome provisório)

O dia a dia das nove ilhas dos Açores, num site gratuito e sem publicidade. Não é um site oficial.

Precisas de Node 24 e pnpm.

```sh
pnpm install
node packages/jobs/src/run.ts                          # recolhe dados reais para apps/site/public/dados
pnpm --filter @acores/site dev
```

Verificar: `pnpm typecheck`, `pnpm test`, `pnpm --filter @acores/site check` e `pnpm e2e` (depois de um build).

- [Especificação](ACORES_DIGITAL_SPEC.md)
- [Confirmações nas fontes](docs/confirmacoes.md)
- [Decisões](docs/decisoes.md)
- [Ligar a recolha de dados](docs/configurar-r2.md)

# Ligar a participação

Só o João pode fazer isto: é a conta dele. Antes de abrir ao público, falta a página de privacidade.

Na pasta `packages/participar`:

```sh
pnpm dlx wrangler login
pnpm dlx wrangler d1 create na-ilha
```

O segundo comando mostra um `database_id`. Cola-o em `wrangler.jsonc`, no lugar de `por-preencher`. Não é segredo. Em `ORIGENS` fica o endereço do site; para mais do que um, separa com vírgulas e sem espaços.

```sh
pnpm dlx wrangler d1 execute na-ilha --remote --file esquema.sql
pnpm dlx wrangler deploy
pnpm dlx wrangler secret put SEGREDO
```

O último pede um texto longo e aleatório, que não aparece no ecrã. Não o guardes no repositório nem numa conversa.

Por fim, liga o botão no site, com o endereço que o `deploy` mostrou:

```sh
gh variable set PUBLIC_RELATOS_URL --body https://<endereço>/relatos
```

Para desligar, apaga a variável e publica o site outra vez.

## Experimentar no computador

```sh
pnpm dlx wrangler d1 execute na-ilha --local --file esquema.sql
pnpm dlx wrangler dev --local --port 8799 --var SEGREDO:local --var ORIGENS:http://localhost:4321
```

Noutro terminal, na raiz, com `PUBLIC_RELATOS_URL=http://127.0.0.1:8799/relatos` definida: `pnpm --filter @acores/site dev`.

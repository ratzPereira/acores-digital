# Ligar os avisos no telemóvel

Só o João pode fazer isto: é a conta dele. Primeiro é preciso ter os dados a atualizar-se sozinhos (`configurar-r2.md`).

Na pasta `packages/avisar`:

```sh
pnpm dlx wrangler login
pnpm dlx wrangler d1 create na-ilha-avisar
```

Cola o `database_id` em `wrangler.jsonc`. Em `DADOS` põe o endereço dos dados, o mesmo de `PUBLIC_DADOS_URL`. Em `ORIGENS` põe o endereço do site.

```sh
pnpm dlx wrangler d1 execute na-ilha-avisar --remote --file esquema.sql
pnpm dlx wrangler deploy
node chaves.mjs | pnpm dlx wrangler secret put CHAVE
```

O último comando mostra a chave pública, que não é segredo. A secreta vai direta para a Cloudflare, sem aparecer. Cola a pública em `CHAVE_PUBLICA`, em `wrangler.jsonc`, e corre outra vez `pnpm dlx wrangler deploy`.

Não corras `chaves.mjs` segunda vez: com chaves novas, quem já tinha pedido avisos deixa de os receber.

Por fim, liga o botão no site e publica-o:

```sh
gh variable set PUBLIC_AVISAR_URL --body https://<endereço>/seguir
gh variable set PUBLIC_AVISAR_CHAVE --body <chave pública>
```

## Como funciona

De 5 em 5 minutos o serviço compara os avisos do IPMA e os trilhos fechados com o que já viu. Põe numa fila os telemóveis que seguem o que é novo e envia 40 por minuto, o que cabe no plano gratuito. Com mil pessoas na mesma ilha, a última recebe cerca de 25 minutos depois da primeira. Se isso apertar, o plano pago permite subir `BATCH`.

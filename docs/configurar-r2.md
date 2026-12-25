# Ligar a recolha de dados

Só o João pode fazer isto: é a conta dele. Os segredos escrevem-se no GitHub, nunca num ficheiro nem numa conversa.

## 1. Cloudflare

1. Em **R2**, ativa a subscrição gratuita. Se pedir cartão, regista-o em `docs/decisoes.md`: era uma dúvida em aberto.
2. Cria um bucket, por exemplo `acores-dados`.
3. Em **Manage API tokens**, cria um token com **Object Read & Write**, limitado a esse bucket. Guarda o Access Key ID e o Secret Access Key.
4. No bucket, em **Settings**, dá acesso público: por agora o endereço `r2.dev`; depois, `dados.<domínio>`.
5. Em **CORS policy**, cola:

```json
[{ "AllowedOrigins": ["*"], "AllowedMethods": ["GET", "HEAD"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 3600 }]
```

## 2. GitHub

Cada comando pede o valor sem o mostrar:

```sh
gh secret set CLOUDFLARE_ACCOUNT_ID
gh secret set R2_ACCESS_KEY_ID
gh secret set R2_SECRET_ACCESS_KEY
gh secret set CONTACT_EMAIL
gh variable set R2_BUCKET --body acores-dados
gh variable set PUBLIC_DADOS_URL --body https://<endereço público do bucket>
gh variable set DADOS_ATIVOS --body true
```

## 3. Confirmar

```sh
gh workflow run dados.yml
gh run watch
```

A partir daí corre sozinho a cada 30 minutos. A fase 1 fecha após 48 horas seguidas.

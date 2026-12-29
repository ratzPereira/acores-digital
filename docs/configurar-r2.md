# Publicar o Na Ilha na Cloudflare

O Pages serve o site. O R2 guarda os ficheiros do tempo, mar, avisos e restantes fontes. O GitHub Actions atualiza esses ficheiros. A app pede os dados ao próprio site em `/dados`.

Para testar localmente basta seguir o [README](../README.md). Este guia é para produção.

## 1. Entrar na Cloudflare e ativar o R2

1. Abre o [painel da Cloudflare](https://dash.cloudflare.com/). Escolhe a conta do projeto.
2. Entra em **Storage & databases → R2 → Overview**. Se a conta for nova, segue a [ativação do R2](https://developers.cloudflare.com/r2/get-started/).
3. Confirma os custos no ecrã antes de aceitar. O [R2 Standard](https://developers.cloudflare.com/r2/pricing/) tem uma franquia mensal e pode cobrar o excedente. Introduz dados de pagamento apenas no painel oficial.
4. Em **Create bucket**, usa `acores-dados`, localização automática e classe **Standard**. Mantém o bucket privado. Se já existir, confirma que pertence ao projeto antes de continuar.

O site usa uma [ligação privada do Pages ao R2](https://developers.cloudflare.com/pages/functions/bindings/#r2-buckets) chamada `DADOS`, definida em [wrangler.jsonc](../apps/site/wrangler.jsonc). A função só serve os JSON autorizados e validados. Deixa `PUBLIC_DADOS_URL` por definir. Dispensa r2.dev, CORS e a compra de um domínio. Só os pedidos em `/dados/*` usam a [quota de Functions](https://developers.cloudflare.com/pages/functions/pricing/).

## 2. Criar o projeto Pages uma vez

Confirma que não há um projeto com o mesmo nome em **Workers & Pages**. No PowerShell, na pasta do repositório, corre um comando de cada vez. Se o Wrangler já tiver acesso à conta certa, salta o primeiro.

```powershell
pnpm dlx wrangler@4.177.0 login --scopes account:read user:read pages:write workers:write
pnpm dlx wrangler@4.177.0 pages project create na-ilha --production-branch main
```

O projeto usa [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) pelo GitHub Actions. Se o endereço atribuído tiver um sufixo, guarda o endereço exato que a Cloudflare mostrar.

## 3. Guardar os acessos no GitHub

Abre [Secrets → Actions](https://github.com/ratzPereira/acores-digital/settings/secrets/actions) num segundo separador. Para cada linha escolhe **New repository secret**, preenche **Name** e **Secret**, e carrega em **Add secret**. Nunca copies estes valores para o chat, código ou capturas de ecrã.

| Name | O que colocar em Secret |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | No painel da Cloudflare, prime Ctrl+K e procura [Copy account ID](https://developers.cloudflare.com/fundamentals/account/find-account-and-zone-ids/). |
| `R2_ACCESS_KEY_ID` | O **Access Key ID** do passo seguinte. |
| `R2_SECRET_ACCESS_KEY` | A **Secret Access Key** do mesmo passo. |
| `CLOUDFLARE_API_TOKEN` | O token do Pages descrito abaixo. |

**Chaves de escrita dos dados.** Em **R2 → Overview → Account Details → API Tokens → Manage**, cria um [token de conta R2](https://developers.cloudflare.com/r2/api/tokens/) com **Object Read & Write**, limitado a **acores-dados**. Dá-lhe o nome `na-ilha-dados`. A Cloudflare só mostra a chave secreta uma vez. Copia os dois campos S3 para os dois segredos R2 acima antes de fechares a página.

**Publicação do site.** Em [API Tokens](https://dash.cloudflare.com/profile/api-tokens), escolhe **Create Token → Custom token → Get started**. Dá-lhe o nome `na-ilha-pages`. Em **Permissions**, escolhe **Account → Cloudflare Pages → Edit**. Limita o acesso à conta do projeto. Continua até **Create Token** e guarda o valor em `CLOUDFLARE_API_TOKEN`. Consulta o [guia oficial de publicação](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/).

Opcionalmente, define `CONTACT_EMAIL` com um endereço de contacto do projeto. Esse endereço segue nos pedidos de recolha às fontes.

## 4. Atualizar os dados e publicar

1. Nas [variáveis de Actions](https://github.com/ratzPereira/acores-digital/settings/variables/actions) confirma `R2_BUCKET` = `acores-dados` e `CLOUDFLARE_PAGES_PROJECT` = `na-ilha`. Quando tiveres o endereço final, podes definir `PUBLIC_SITIO` e `SITE_URL` com o URL HTTPS sem barra final.
2. Com os acessos guardados, altera `DADOS_ATIVOS` para `true`.
3. Abre [Dados](https://github.com/ratzPereira/acores-digital/actions/workflows/dados.yml), escolhe **Run workflow → main → Run workflow** e verifica o passo de recolha. O GitHub agenda uma verificação a cada 15 minutos e após publicações bem-sucedidas. Cada fonte mantém o seu intervalo de recolha. Pode haver atrasos. A página Estado assinala uma pausa superior a uma hora.
4. Em **R2 → acores-dados → Objects**, confirma que há `status.json`, `now.json`, `hours.json`, `sea.json` e `warnings.json`. Confirma a hora e o estado de cada fonte. Uma execução verde pode incluir uma falha isolada.
5. Cada envio para `main` inicia o [Deploy](https://github.com/ratzPereira/acores-digital/actions/workflows/deploy.yml). A publicação exige que a CI passe, incluindo os testes no browser. Os pull requests só correm a CI. Se houver vários envios seguidos, a publicação dá prioridade à versão mais recente. Para repetir a publicação, escolhe **Run workflow → main → Run workflow**.
6. Abre o endereço de produção indicado no Pages. Testa `/estado`, `/dados/now.json`, `/hoje/terceira#natureza` e `/explorar`. Uma lista de avisos em falta continua a ser uma leitura indisponível.

Para parar a recolha, coloca `DADOS_ATIVOS` em `false`. A aplicação indica quando as leituras ficam antigas.

### Como detetar atrasos

Em cada pedido ao R2, o Pages verifica a validade com o seu próprio relógio. Um pedido `HEAD /dados/status.json` devolve o cabeçalho `X-Dados-Antigos: 1` quando a última ronda tiver mais de uma hora. Para verificar especificamente os avisos, usa `HEAD /dados/warnings.json`. O Pages regista estes dois atrasos nos logs quando recebe o pedido. A última leitura válida continua acessível. Uma resposta HTTP 200, só por si, não garante que os dados estejam atuais.

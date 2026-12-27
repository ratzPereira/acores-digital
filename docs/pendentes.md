# À espera do João

Nada disto trava o trabalho. Quando algo ficar resolvido, apaga a linha.

## Para abrir o site ao público

- [ ] **Conta Cloudflare e R2**, para os dados se atualizarem sozinhos: `configurar-r2.md`.
- [ ] **Ligar a participação** nas praias: `ligar-participacao.md`. Precisa da mesma conta.
- [ ] **Ligar os avisos no telemóvel:** `ligar-avisos.md`. Precisa da mesma conta.
- [ ] **Contacto na página de privacidade.** Tem de dizer quem é o responsável e como lhe escrever. Diz-me que nome e que email queres públicos.
- [ ] **Ler a página `/privacidade`** e confirmar que concordas. Não é um parecer jurídico.
- [ ] **Domínio** nailha.pt. Depois, pôr o endereço na variável `PUBLIC_SITIO`, para os motores de busca ligarem as páginas em português às de inglês.
- [ ] **Página `/sobre`:** queres dizer quem faz o site? O email de contacto entra na variável `PUBLIC_CONTACTO`.

## Todos os meses, no dia 1

- [ ] **Preço dos combustíveis.** A partir do dia 29, o GitHub abre uma issue a lembrar o que falta. Vês os preços no [Jornal Oficial](https://jo.azores.gov.pt/), I Série, e escreve-los [neste formulário](https://github.com/ratzPereira/acores-digital/actions/workflows/combustiveis.yml), no botão "Run workflow". Podes pô-los antes do dia 1: o site troca-os sozinho à meia-noite. Enquanto o site não tiver publicação automática, é preciso correr também o "Deploy".

## Uma vez por ano, em dezembro

- [ ] **Chuvas de estrelas:** pôr as datas do ano seguinte em `packages/core/src/sky.ts`, do calendário da International Meteor Organization. As que lá estão são de 2027.
- [ ] **Horários dos parques de merendas:** confirmar em drrf.azores.gov.pt e atualizar `tools/passeios/gerar.py`.

## Pedidos para enviar (rascunhos em `pedidos.md`)

- [ ] IPMA, jornais e Instituto Hidrográfico.
- [ ] **combustivel.com.pt:** pedir licença para ler a gasolina e o gasóleo. A recolha já está pronta. Quando disserem que sim, cria no GitHub a variável `COMBUSTIVEIS_AUTO` com o valor `true` (Settings, Secrets and variables, Actions, Variables).
- [ ] **Jornal Oficial:** recusou o nosso programa. Com autorização, os preços dos combustíveis passam a atualizar-se sozinhos.
- [ ] **Direção Regional do Turismo:** falta a camada do Pico nos dados abertos. Os 14 trilhos aparecem só com o ponto de início.
- [ ] **Turismo dos Açores:** avisar que lemos a lista de trilhos fechados de 6 em 6 horas. O site não proíbe, mas também não declara licença.

- [ ] **Atlânticoline, SATA, ANA, AzoresBus e MobiAzores:** autorização para mostrar horários e cancelamentos no próprio site. Até lá, ligamos às páginas deles.

- [ ] **Câmaras da Praia da Vitória e de Angra:** autorização para mostrar as datas das touradas à corda. A recolha da Praia já está pronta: quando disserem que sim, avisa-me para a ligar.

- [ ] **farmaciasdeservico.net:** autorização para mostrar a farmácia de serviço no nosso site. Até lá, ligamos à página de cada concelho.
- [ ] **AZ Praias (Faial):** propor parceria nas condições das praias. Confirma primeiro o contacto na aplicação deles.

- [ ] **Viral Agenda** (viral@viralagenda.com): pedir a chave da API, para mostrar concertos, teatro e cinema. É a única fonte de eventos com API que encontrei.

## Para confirmar com quem conhece

- [ ] **Miradouros:** os da tua ilha estão certos? Falta algum importante? E o "está destapado?" costuma acertar? Compara quando passares por lá.
- [ ] **Parques de merendas:** no Corvo não confirmei nenhum. Muitos merendários de São Miguel, do Faial e de outras ilhas estão com "horário por confirmar".
- [ ] **Inglês:** se tiveres família emigrada, pede-lhe que leia algumas páginas em `/en` e diga o que soa mal.
- [ ] **Touradas:** a época é mesmo de 1 de maio a 15 de outubro?
- [ ] **Festas:** falta alguma festa grande na tua ilha? E a altura do ano está certa? A lista está em `packages/core/src/calendar.ts`.
- [ ] **Feriado da Povoação:** duas listas dão o dia a seguir ao Corpo de Deus (28 de maio de 2027). Chamam-lhe "Oitava", que seria uma semana depois. Confirmar com a câmara.

- [ ] **Barcos:** as linhas, as durações e as épocas estão certas? Vêm do OpenStreetMap.
- [ ] **Autocarros:** São Jorge, Santa Maria e Flores têm muito poucas paragens marcadas no OpenStreetMap. Qualquer pessoa as pode acrescentar.

- [ ] As cinco praias com sítio aproximado e os 43 nomes fora da lista oficial: `praias-por-confirmar.md`.
- [ ] Trilhos da tua ilha: o traçado e o ponto de início estão certos?
- [ ] **Telefones:** 33 números por confirmar em `telefones-por-confirmar.md`. Os mais importantes são os Bombeiros de Santa Maria e a PSP da Horta e de Angra.

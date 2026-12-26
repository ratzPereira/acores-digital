# Praias: o que falta confirmar

O site mostra as 88 águas balneares da lista oficial de 2026, com o nome, a ilha e o concelho do Jornal Oficial. Um teste
(`apps/site/src/data/praias.test.ts`) falha se algum deixar de bater certo.

## Sítio aproximado

O nome e a ilha estão certos. O ponto no mapa pode estar deslocado, e a ficha da praia di-lo. O perfil oficial em PDF tem o
sítio exato, mas o portal responde 403 a programas: é preciso abri-lo à mão.

- [ ] **Poças Sul dos Mosteiros** (sao-miguel, PTAW8T): só há a coordenada da APA, e cai no mar. [Perfil oficial](https://portal.azores.gov.pt/documents/37132/19761109/Ponta_Delgada_2026_perfil_agua_balnear_pocas_mosteiros.pdf/0f85877b-a19b-b517-8bda-75381d74187c)
- [ ] **Poceirões** (graciosa, PTAN9W): o OpenStreetMap dá este nome a um sítio junto ao Barro Vermelho, a 3,7 km. [Perfil oficial](https://portal.azores.gov.pt/documents/37132/19760554/SCGraciosa_2026_perfis_agua_balnear_poceroes.pdf/72c976b9-1122-8414-beb1-b37d98ac8dd8)
- [ ] **Portinhos - Fajã Grande** (sao-jorge, PTAK3W): a coordenada da APA cai na vila da Calheta, a 2,1 km do ponto que o OpenStreetMap marca com este código. [Perfil oficial](https://portal.azores.gov.pt/documents/37132/19761565/perfis_Aguas_Balneares_Sao_Jorge_2026_portinho.pdf/7665bbe7-f727-e96b-4665-758ebe28af80)
- [ ] **Poça dos Frades** (sao-jorge, PTAK3T): só há a coordenada da APA. [Perfil oficial](https://portal.azores.gov.pt/documents/37132/19761565/perfis_Aguas_Balneares_Sao_Jorge_2026_frades.pdf/dcbaaf7e-765b-c2e2-8d67-ab0aee700677)
- [ ] **Preguiça – Velas** (sao-jorge, PTAH7J): só há a coordenada da APA, e cai no mar. [Perfil oficial](https://portal.azores.gov.pt/documents/37132/19761565/perfis_Aguas_Balneares_Sao_Jorge_2026_preguica.pdf/5841c6e0-2ca6-ab7d-274e-dd886d230cef)

## Fora do site

Vinham do OpenStreetMap e não estão na lista oficial. Os nomes não têm confirmação, e a APA desaconselha o banho fora da
lista. Só entram se alguém que conheça o sítio confirmar o nome, e com essa indicação na ficha.

- [ ] Calhau Miúdo (sao-miguel): 37.84463, -25.69286
- [ ] Piscina do Faial da Terra (sao-miguel): 37.74171, -25.19415
- [ ] Porto de Santa Iria (sao-miguel): 37.8358, -25.48444
- [ ] Poça da Raçoula (sao-miguel): 37.78278, -25.77289
- [ ] Praia da Amora (sao-miguel): 37.72452, -25.35004
- [ ] Praia da Caloura (sao-miguel): 37.71725, -25.51851
- [ ] Praia da Pedreira (sao-miguel): 37.71574, -25.46329
- [ ] Praia da Viola (sao-miguel): 37.83892, -25.36776
- [ ] Praia de Calhau D'Areia (sao-miguel): 37.71648, -25.40997
- [ ] Praia de Santana (sao-miguel): 37.81458, -25.56069
- [ ] Praia do Calhau d'Areia (sao-miguel): 37.83365, -25.38637
- [ ] Praia do Degredo (sao-miguel): 37.71624, -25.45517
- [ ] Praia do Lombo Gordo (sao-miguel): 37.78619, -25.14219
- [ ] Praia do Monte Verde (sao-miguel): 37.82298, -25.5278
- [ ] Zona Balnear da Foz da Ribeira das Coelhas (sao-miguel): 37.85528, -25.29684
- [ ] Zona Balnear do Lenho Achada/Achadinha (sao-miguel): 37.85859, -25.27364
- [ ] Zona Balnear dos Moinhos das Relvas (sao-miguel): 37.85527, -25.28917
- [ ] Fajã do Ficher (terceira): 38.64769, -27.15368
- [ ] Piscina da Caldeira (terceira): 38.78196, -27.12066
- [ ] Poceirões (graciosa): 39.09629, -28.02944
- [ ] Calheta (sao-jorge): 38.60119, -28.01006
- [ ] Fajã dos Vimes (sao-jorge): 38.58197, -27.93074
- [ ] Topo (sao-jorge): 38.54766, -27.75313
- [ ] Urzelina (sao-jorge): 38.64516, -28.13264
- [ ] Baía das Canas (pico): 38.48964, -28.23534
- [ ] Piscina Natural do Cabrito (pico): 38.55781, -28.38905
- [ ] Portinho do Lajido (pico): 38.55859, -28.42759
- [ ] Porto da Formosinha (pico): 38.55183, -28.50444
- [ ] Poça da Barca (pico): 38.55763, -28.42981
- [ ] Porto da Fajã (faial): 38.61241, -28.76257
- [ ] Porto da Feteira (faial): 38.52321, -28.6711
- [ ] Porto do Comprido (faial): 38.59097, -28.82779
- [ ] Porto do Salão (faial): 38.62579, -28.65729
- [ ] Poça da Rainha (Lajinha) (faial): 38.52247, -28.65129
- [ ] Praia da Boca da Grota (faial): 38.56508, -28.60957
- [ ] Praia do Porto de Pedro Miguel (faial): 38.56798, -28.60512
- [ ] Praia do Varadouro (faial): 38.56586, -28.76972
- [ ] Praia dos Ingleses (faial): 38.56109, -28.61167
- [ ] Zona de Banhos do Porto da Boca da Ribeira (faial): 38.59103, -28.59971
- [ ] Zona de Banhos do Porto da Eira (faial): 38.63463, -28.67278
- [ ] Baía de Alagoa (flores): 39.47423, -31.14852
- [ ] Praia das Lajes ou Calheta (flores): 39.37969, -31.17112
- [ ] Poça da Barroca (corvo): 39.67415, -31.12243

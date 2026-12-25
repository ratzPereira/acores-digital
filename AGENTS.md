# Açores Digital
Site público, gratuito e sem anúncios com o dia a dia das nove ilhas. Spec: ACORES_DIGITAL_SPEC.md

- Trabalha por fases e para no fim de cada uma.
- CONFIRMAR = verificar na fonte real antes de escrever código. Registar em docs/confirmacoes.md.
- O browser nunca chama fontes externas; lê só o nosso JSON.
- Um job que falha mantém a última versão boa. Nunca publicar dados que não passem no Zod.
- "Sem dados" e "sem avisos" são estados diferentes. Sempre.
- Notícias: só título, jornal e link.
- Voos, eventos e câmaras: só com autorização e o interruptor ligado.
- 403, CAPTCHA ou robots.txt a proibir: parar e registar, não contornar.
- Horas guardadas em UTC, mostradas em Atlantic/Azores.
- Interface em português de Portugal, por tu.

# Auditoria de pagamentos pendentes (D4)

Procedimento **somente leitura** para rodar em produção **antes** de aplicar o
hotfix P0+P1 (`20261210000001` e `20261210000002`). Só com autorização
específica. Não cancela, não apaga e não altera nenhum registro.

## O que responde

| Pergunta | Onde |
|---|---|
| Total de pagamentos pendentes | consulta 2, `total_pendentes` |
| Pendentes com medições já pagas | consulta 2, `com_medicoes_ja_pagas`; situações 2 e 5 |
| Pendentes com medições corrigidas | consulta 2, `com_medicoes_corrigidas` |
| Pendentes com medições canceladas | consulta 2, `com_medicoes_canceladas` |
| Pendentes sem vínculo identificável | consulta 2, `sem_vinculo_identificavel`; situação 1 |
| Valor registrado × recalculado | consultas 1, 3 e 4: `valor_registrado`, `valor_recalculado`, `diferenca` |

"Recalculado" é exatamente o que a migration fará: cada medição **ativa** fica
com o primeiro pagamento que cobre a sua data (realizados primeiro, depois
pendentes, por ordem de criação). Validado no banco local: a previsão do script
coincidiu com os vínculos criados pela migration em 9 de 9 pendentes.

## Situações e tratamento recomendado

| Situação | Significado | Recomendação |
|---|---|---|
| 1 SEM_VINCULO | nenhuma medição no período | depois do hotfix não pode ser realizado; confirmar com o gestor e cancelar com motivo, pela API |
| 2 TOTALMENTE_JA_PAGO | todo o trabalho já está em pagamento realizado | seria pagamento em dobro: não pagar; cancelar com motivo |
| 3 DUPLICADO_DE_PENDENTE | mesmo trabalho de um pendente mais antigo | manter o mais antigo; cancelar este |
| 4 SO_CORRIGIDAS_CANCELADAS_OU_AGUARDANDO | nenhuma medição ativa | revisar com o gestor: aprovar, registrar nova medição ou cancelar |
| 5 PARCIALMENTE_JA_PAGO | parte já paga em outro pagamento | o valor cai na realização; conferir com o financeiro |
| 6 VALOR_DIVERGENTE | valor registrado ≠ soma das medições ativas | a realização usa o recalculado; conferir antes de pagar |
| 7 CONSISTENTE | vínculo e valor batem | nenhuma ação |

Todo cancelamento recomendado é **decisão humana**, feito depois pela API
(com motivo e trilha), nunca por este script.

## Garantias técnicas

- `BEGIN TRANSACTION ... READ ONLY`: o PostgreSQL recusa qualquer escrita
  (testado: `cannot execute UPDATE in a read-only transaction`).
- Só tabelas base (`pagamento`, `medicao`, `obra`): roda no esquema atual de
  produção, sem o hotfix.
- Sem nomes de pessoas no resultado: apenas ids, períodos e valores.
- `statement_timeout` 60 s e `lock_timeout` 2 s; termina em `ROLLBACK`.

## Como rodar (com autorização)

```bash
psql "$URL_SOMENTE_LEITURA" -X -v ON_ERROR_STOP=1 \
  -f supabase/auditoria/auditoria_pagamentos_pendentes.sql > auditoria-AAAAMMDD.txt
```

Use uma credencial de leitura, nunca a service_role da API. O arquivo de saída
contém ids de produção: guarde fora do Git.

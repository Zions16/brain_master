-- ═════════════════════════════════════════════════════════════════════════════
-- Auditoria SOMENTE LEITURA dos pagamentos PENDENTES (decisão D4, 2026-12-11)
--
-- Objetivo: antes de aplicar o hotfix P0+P1 em produção, saber o que acontecerá
-- com cada pagamento pendente quando a migration vincular as medições aos
-- pagamentos (§4 de 20261210000001): realizados primeiro, depois pendentes,
-- cada grupo por ordem de criação; cada medição ATIVA fica com o primeiro
-- pagamento cujo período a cobre.
--
-- Garantias deste script:
--   * transação READ ONLY: o PostgreSQL recusa qualquer escrita (25006);
--   * só SELECT nas tabelas base (pagamento, medicao, obra) — funciona ANTES do
--     hotfix (não usa pagamento_medicao nem substitui_id);
--   * não devolve nome de pessoa: só ids, empresa, obra, período e valores;
--   * timeouts curtos: não segura bloqueio em produção;
--   * termina em ROLLBACK.
--
-- Execução em produção: SOMENTE com autorização específica, por quem tem a
-- conexão de leitura. Exemplo (psql):
--   psql "$URL_SOMENTE_LEITURA" -X -v ON_ERROR_STOP=1 -f supabase/auditoria/auditoria_pagamentos_pendentes.sql
-- ═════════════════════════════════════════════════════════════════════════════

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '60s';
SET LOCAL lock_timeout = '2s';
SET LOCAL idle_in_transaction_session_timeout = '120s';

-- Prova de que a sessão é somente leitura (deve mostrar "on").
SHOW transaction_read_only;

-- Cada consulta abaixo repete o mesmo bloco WITH (a transação é READ ONLY:
-- nem view temporária pode ser criada). O bloco:
--   candidatos/dono   — quem fica com cada medição ATIVA na ordem da migration;
--   _aud_base         — cada pendente com as medições do seu período;
--   _aud_pagamento    — contagens e valores por pendente;
--   _aud_classificado — situação + observações.

-- ── 1. Resumo por situação ──────────────────────────────────────────────────
WITH candidatos AS (
  SELECT m.id AS medicao_id, p.id AS pagamento_id, p.status AS pagamento_status,
         row_number() OVER (
           PARTITION BY m.id
           ORDER BY (p.status = 'realizado') DESC, p.created_at, p.id) AS ordem
    FROM public.medicao m
    JOIN public.pagamento p
      ON p.obra_id = m.obra_id AND p.funcionario_id = m.funcionario_id
     AND m.data BETWEEN p.periodo_inicio AND p.periodo_fim
   WHERE m.status = 'ativa' AND p.status IN ('realizado', 'pendente')
),
dono AS (
  SELECT medicao_id, pagamento_id AS dono_id, pagamento_status AS dono_status
    FROM candidatos WHERE ordem = 1
),
_aud_base AS (
  SELECT p.id AS pagamento_id, o.empresa_id, p.obra_id, p.funcionario_id,
         p.periodo_inicio, p.periodo_fim, p.created_at, p.valor_total AS valor_registrado,
         m.id AS medicao_id, m.status AS medicao_status, m.valor_calculado,
         d.dono_id, d.dono_status
    FROM public.pagamento p
    JOIN public.obra o ON o.id = p.obra_id
    LEFT JOIN public.medicao m
      ON m.obra_id = p.obra_id AND m.funcionario_id = p.funcionario_id
     AND m.data BETWEEN p.periodo_inicio AND p.periodo_fim
    LEFT JOIN dono d ON d.medicao_id = m.id
   WHERE p.status = 'pendente'
),
_aud_pagamento AS (
  SELECT pagamento_id, empresa_id, obra_id, funcionario_id, periodo_inicio, periodo_fim, created_at,
         valor_registrado,
         count(medicao_id)                                                             AS medicoes_no_periodo,
         count(*) FILTER (WHERE medicao_status = 'ativa')                              AS ativas,
         count(*) FILTER (WHERE medicao_status = 'ativa' AND dono_id = pagamento_id)   AS ativas_deste_pagamento,
         count(*) FILTER (WHERE medicao_status = 'ativa' AND dono_status = 'realizado') AS ativas_ja_pagas,
         count(*) FILTER (WHERE medicao_status = 'ativa' AND dono_status = 'pendente'
                            AND dono_id <> pagamento_id)                              AS ativas_em_pendente_anterior,
         count(*) FILTER (WHERE medicao_status = 'corrigida')                          AS corrigidas,
         count(*) FILTER (WHERE medicao_status = 'cancelada')                          AS canceladas,
         count(*) FILTER (WHERE medicao_status IN ('pendente', 'pendente_aprovacao'))  AS aguardando_aprovacao,
         coalesce(sum(valor_calculado) FILTER (WHERE medicao_status = 'ativa' AND dono_id = pagamento_id), 0)
                                                                                       AS valor_recalculado,
         coalesce(sum(valor_calculado) FILTER (WHERE medicao_status = 'ativa' AND dono_status = 'realizado'), 0)
                                                                                       AS valor_ja_pago_em_outro
    FROM _aud_base
   GROUP BY 1, 2, 3, 4, 5, 6, 7, 8
),
_aud_classificado AS (
  SELECT a.*,
         a.valor_recalculado - a.valor_registrado AS diferenca,
         CASE
           WHEN a.medicoes_no_periodo = 0                                      THEN '1_SEM_VINCULO'
           WHEN a.ativas_deste_pagamento = 0 AND a.ativas_ja_pagas > 0          THEN '2_TOTALMENTE_JA_PAGO'
           WHEN a.ativas_deste_pagamento = 0 AND a.ativas_em_pendente_anterior > 0 THEN '3_DUPLICADO_DE_PENDENTE'
           WHEN a.ativas_deste_pagamento = 0                                    THEN '4_SO_CORRIGIDAS_CANCELADAS_OU_AGUARDANDO'
           WHEN a.ativas_ja_pagas > 0 OR a.ativas_em_pendente_anterior > 0      THEN '5_PARCIALMENTE_JA_PAGO'
           WHEN a.valor_recalculado <> a.valor_registrado                       THEN '6_VALOR_DIVERGENTE'
           ELSE                                                                      '7_CONSISTENTE'
         END AS situacao,
         concat_ws(', ',
           CASE WHEN a.corrigidas > 0 THEN 'tem medição corrigida' END,
           CASE WHEN a.canceladas > 0 THEN 'tem medição cancelada' END,
           CASE WHEN a.aguardando_aprovacao > 0 THEN 'tem medição aguardando aprovação' END,
           CASE WHEN a.valor_recalculado <> a.valor_registrado THEN 'valor muda na realização' END) AS observacoes
    FROM _aud_pagamento a
)
SELECT situacao,
       count(*)                       AS pagamentos,
       sum(valor_registrado)          AS valor_registrado,
       sum(valor_recalculado)         AS valor_recalculado,
       sum(diferenca)                 AS diferenca,
       CASE situacao
         WHEN '1_SEM_VINCULO'            THEN 'Não há medição no período. Após o hotfix não pode ser realizado (BM_SEM_MEDICOES). Confirmar com o gestor e CANCELAR com motivo, pela API.'
         WHEN '2_TOTALMENTE_JA_PAGO'     THEN 'Todo o trabalho do período já está em pagamento REALIZADO: seria pagamento em dobro. NÃO pagar; cancelar com motivo após conferência.'
         WHEN '3_DUPLICADO_DE_PENDENTE'  THEN 'Mesmo trabalho de outro pendente mais antigo. Manter o mais antigo; cancelar este com motivo após conferência.'
         WHEN '4_SO_CORRIGIDAS_CANCELADAS_OU_AGUARDANDO' THEN 'Nenhuma medição ativa: corrigidas (legado, nunca pagas), canceladas ou aguardando aprovação. Revisar com o gestor: aprovar, registrar nova medição ou cancelar o pagamento.'
         WHEN '5_PARCIALMENTE_JA_PAGO'   THEN 'Parte do trabalho já está em outro pagamento; o valor cai na realização. Conferir com o financeiro antes de pagar.'
         WHEN '6_VALOR_DIVERGENTE'       THEN 'Valor registrado difere da soma das medições ativas; a realização usa o recalculado. Conferir antes de pagar.'
         ELSE                                 'Sem ação: o vínculo e o valor batem.'
       END AS recomendacao
  FROM _aud_classificado
 GROUP BY situacao
 ORDER BY situacao;

-- ── 2. Totais gerais ────────────────────────────────────────────────────────
WITH candidatos AS (
  SELECT m.id AS medicao_id, p.id AS pagamento_id, p.status AS pagamento_status,
         row_number() OVER (
           PARTITION BY m.id
           ORDER BY (p.status = 'realizado') DESC, p.created_at, p.id) AS ordem
    FROM public.medicao m
    JOIN public.pagamento p
      ON p.obra_id = m.obra_id AND p.funcionario_id = m.funcionario_id
     AND m.data BETWEEN p.periodo_inicio AND p.periodo_fim
   WHERE m.status = 'ativa' AND p.status IN ('realizado', 'pendente')
),
dono AS (
  SELECT medicao_id, pagamento_id AS dono_id, pagamento_status AS dono_status
    FROM candidatos WHERE ordem = 1
),
_aud_base AS (
  SELECT p.id AS pagamento_id, o.empresa_id, p.obra_id, p.funcionario_id,
         p.periodo_inicio, p.periodo_fim, p.created_at, p.valor_total AS valor_registrado,
         m.id AS medicao_id, m.status AS medicao_status, m.valor_calculado,
         d.dono_id, d.dono_status
    FROM public.pagamento p
    JOIN public.obra o ON o.id = p.obra_id
    LEFT JOIN public.medicao m
      ON m.obra_id = p.obra_id AND m.funcionario_id = p.funcionario_id
     AND m.data BETWEEN p.periodo_inicio AND p.periodo_fim
    LEFT JOIN dono d ON d.medicao_id = m.id
   WHERE p.status = 'pendente'
),
_aud_pagamento AS (
  SELECT pagamento_id, empresa_id, obra_id, funcionario_id, periodo_inicio, periodo_fim, created_at,
         valor_registrado,
         count(medicao_id)                                                             AS medicoes_no_periodo,
         count(*) FILTER (WHERE medicao_status = 'ativa')                              AS ativas,
         count(*) FILTER (WHERE medicao_status = 'ativa' AND dono_id = pagamento_id)   AS ativas_deste_pagamento,
         count(*) FILTER (WHERE medicao_status = 'ativa' AND dono_status = 'realizado') AS ativas_ja_pagas,
         count(*) FILTER (WHERE medicao_status = 'ativa' AND dono_status = 'pendente'
                            AND dono_id <> pagamento_id)                              AS ativas_em_pendente_anterior,
         count(*) FILTER (WHERE medicao_status = 'corrigida')                          AS corrigidas,
         count(*) FILTER (WHERE medicao_status = 'cancelada')                          AS canceladas,
         count(*) FILTER (WHERE medicao_status IN ('pendente', 'pendente_aprovacao'))  AS aguardando_aprovacao,
         coalesce(sum(valor_calculado) FILTER (WHERE medicao_status = 'ativa' AND dono_id = pagamento_id), 0)
                                                                                       AS valor_recalculado,
         coalesce(sum(valor_calculado) FILTER (WHERE medicao_status = 'ativa' AND dono_status = 'realizado'), 0)
                                                                                       AS valor_ja_pago_em_outro
    FROM _aud_base
   GROUP BY 1, 2, 3, 4, 5, 6, 7, 8
),
_aud_classificado AS (
  SELECT a.*,
         a.valor_recalculado - a.valor_registrado AS diferenca,
         CASE
           WHEN a.medicoes_no_periodo = 0                                      THEN '1_SEM_VINCULO'
           WHEN a.ativas_deste_pagamento = 0 AND a.ativas_ja_pagas > 0          THEN '2_TOTALMENTE_JA_PAGO'
           WHEN a.ativas_deste_pagamento = 0 AND a.ativas_em_pendente_anterior > 0 THEN '3_DUPLICADO_DE_PENDENTE'
           WHEN a.ativas_deste_pagamento = 0                                    THEN '4_SO_CORRIGIDAS_CANCELADAS_OU_AGUARDANDO'
           WHEN a.ativas_ja_pagas > 0 OR a.ativas_em_pendente_anterior > 0      THEN '5_PARCIALMENTE_JA_PAGO'
           WHEN a.valor_recalculado <> a.valor_registrado                       THEN '6_VALOR_DIVERGENTE'
           ELSE                                                                      '7_CONSISTENTE'
         END AS situacao,
         concat_ws(', ',
           CASE WHEN a.corrigidas > 0 THEN 'tem medição corrigida' END,
           CASE WHEN a.canceladas > 0 THEN 'tem medição cancelada' END,
           CASE WHEN a.aguardando_aprovacao > 0 THEN 'tem medição aguardando aprovação' END,
           CASE WHEN a.valor_recalculado <> a.valor_registrado THEN 'valor muda na realização' END) AS observacoes
    FROM _aud_pagamento a
)
SELECT count(*)                                              AS total_pendentes,
       count(*) FILTER (WHERE ativas_ja_pagas > 0)           AS com_medicoes_ja_pagas,
       count(*) FILTER (WHERE corrigidas > 0)                AS com_medicoes_corrigidas,
       count(*) FILTER (WHERE canceladas > 0)                AS com_medicoes_canceladas,
       count(*) FILTER (WHERE medicoes_no_periodo = 0)       AS sem_vinculo_identificavel,
       count(*) FILTER (WHERE valor_recalculado <> valor_registrado) AS com_valor_divergente,
       count(DISTINCT empresa_id)                            AS empresas_afetadas
  FROM _aud_classificado;

-- ── 3. Por empresa ──────────────────────────────────────────────────────────
WITH candidatos AS (
  SELECT m.id AS medicao_id, p.id AS pagamento_id, p.status AS pagamento_status,
         row_number() OVER (
           PARTITION BY m.id
           ORDER BY (p.status = 'realizado') DESC, p.created_at, p.id) AS ordem
    FROM public.medicao m
    JOIN public.pagamento p
      ON p.obra_id = m.obra_id AND p.funcionario_id = m.funcionario_id
     AND m.data BETWEEN p.periodo_inicio AND p.periodo_fim
   WHERE m.status = 'ativa' AND p.status IN ('realizado', 'pendente')
),
dono AS (
  SELECT medicao_id, pagamento_id AS dono_id, pagamento_status AS dono_status
    FROM candidatos WHERE ordem = 1
),
_aud_base AS (
  SELECT p.id AS pagamento_id, o.empresa_id, p.obra_id, p.funcionario_id,
         p.periodo_inicio, p.periodo_fim, p.created_at, p.valor_total AS valor_registrado,
         m.id AS medicao_id, m.status AS medicao_status, m.valor_calculado,
         d.dono_id, d.dono_status
    FROM public.pagamento p
    JOIN public.obra o ON o.id = p.obra_id
    LEFT JOIN public.medicao m
      ON m.obra_id = p.obra_id AND m.funcionario_id = p.funcionario_id
     AND m.data BETWEEN p.periodo_inicio AND p.periodo_fim
    LEFT JOIN dono d ON d.medicao_id = m.id
   WHERE p.status = 'pendente'
),
_aud_pagamento AS (
  SELECT pagamento_id, empresa_id, obra_id, funcionario_id, periodo_inicio, periodo_fim, created_at,
         valor_registrado,
         count(medicao_id)                                                             AS medicoes_no_periodo,
         count(*) FILTER (WHERE medicao_status = 'ativa')                              AS ativas,
         count(*) FILTER (WHERE medicao_status = 'ativa' AND dono_id = pagamento_id)   AS ativas_deste_pagamento,
         count(*) FILTER (WHERE medicao_status = 'ativa' AND dono_status = 'realizado') AS ativas_ja_pagas,
         count(*) FILTER (WHERE medicao_status = 'ativa' AND dono_status = 'pendente'
                            AND dono_id <> pagamento_id)                              AS ativas_em_pendente_anterior,
         count(*) FILTER (WHERE medicao_status = 'corrigida')                          AS corrigidas,
         count(*) FILTER (WHERE medicao_status = 'cancelada')                          AS canceladas,
         count(*) FILTER (WHERE medicao_status IN ('pendente', 'pendente_aprovacao'))  AS aguardando_aprovacao,
         coalesce(sum(valor_calculado) FILTER (WHERE medicao_status = 'ativa' AND dono_id = pagamento_id), 0)
                                                                                       AS valor_recalculado,
         coalesce(sum(valor_calculado) FILTER (WHERE medicao_status = 'ativa' AND dono_status = 'realizado'), 0)
                                                                                       AS valor_ja_pago_em_outro
    FROM _aud_base
   GROUP BY 1, 2, 3, 4, 5, 6, 7, 8
),
_aud_classificado AS (
  SELECT a.*,
         a.valor_recalculado - a.valor_registrado AS diferenca,
         CASE
           WHEN a.medicoes_no_periodo = 0                                      THEN '1_SEM_VINCULO'
           WHEN a.ativas_deste_pagamento = 0 AND a.ativas_ja_pagas > 0          THEN '2_TOTALMENTE_JA_PAGO'
           WHEN a.ativas_deste_pagamento = 0 AND a.ativas_em_pendente_anterior > 0 THEN '3_DUPLICADO_DE_PENDENTE'
           WHEN a.ativas_deste_pagamento = 0                                    THEN '4_SO_CORRIGIDAS_CANCELADAS_OU_AGUARDANDO'
           WHEN a.ativas_ja_pagas > 0 OR a.ativas_em_pendente_anterior > 0      THEN '5_PARCIALMENTE_JA_PAGO'
           WHEN a.valor_recalculado <> a.valor_registrado                       THEN '6_VALOR_DIVERGENTE'
           ELSE                                                                      '7_CONSISTENTE'
         END AS situacao,
         concat_ws(', ',
           CASE WHEN a.corrigidas > 0 THEN 'tem medição corrigida' END,
           CASE WHEN a.canceladas > 0 THEN 'tem medição cancelada' END,
           CASE WHEN a.aguardando_aprovacao > 0 THEN 'tem medição aguardando aprovação' END,
           CASE WHEN a.valor_recalculado <> a.valor_registrado THEN 'valor muda na realização' END) AS observacoes
    FROM _aud_pagamento a
)
SELECT empresa_id, situacao, count(*) AS pagamentos, sum(valor_registrado) AS valor_registrado, sum(diferenca) AS diferenca
  FROM _aud_classificado
 GROUP BY 1, 2
 ORDER BY 1, 2;

-- ── 4. Detalhe (só ids e números) ───────────────────────────────────────────
WITH candidatos AS (
  SELECT m.id AS medicao_id, p.id AS pagamento_id, p.status AS pagamento_status,
         row_number() OVER (
           PARTITION BY m.id
           ORDER BY (p.status = 'realizado') DESC, p.created_at, p.id) AS ordem
    FROM public.medicao m
    JOIN public.pagamento p
      ON p.obra_id = m.obra_id AND p.funcionario_id = m.funcionario_id
     AND m.data BETWEEN p.periodo_inicio AND p.periodo_fim
   WHERE m.status = 'ativa' AND p.status IN ('realizado', 'pendente')
),
dono AS (
  SELECT medicao_id, pagamento_id AS dono_id, pagamento_status AS dono_status
    FROM candidatos WHERE ordem = 1
),
_aud_base AS (
  SELECT p.id AS pagamento_id, o.empresa_id, p.obra_id, p.funcionario_id,
         p.periodo_inicio, p.periodo_fim, p.created_at, p.valor_total AS valor_registrado,
         m.id AS medicao_id, m.status AS medicao_status, m.valor_calculado,
         d.dono_id, d.dono_status
    FROM public.pagamento p
    JOIN public.obra o ON o.id = p.obra_id
    LEFT JOIN public.medicao m
      ON m.obra_id = p.obra_id AND m.funcionario_id = p.funcionario_id
     AND m.data BETWEEN p.periodo_inicio AND p.periodo_fim
    LEFT JOIN dono d ON d.medicao_id = m.id
   WHERE p.status = 'pendente'
),
_aud_pagamento AS (
  SELECT pagamento_id, empresa_id, obra_id, funcionario_id, periodo_inicio, periodo_fim, created_at,
         valor_registrado,
         count(medicao_id)                                                             AS medicoes_no_periodo,
         count(*) FILTER (WHERE medicao_status = 'ativa')                              AS ativas,
         count(*) FILTER (WHERE medicao_status = 'ativa' AND dono_id = pagamento_id)   AS ativas_deste_pagamento,
         count(*) FILTER (WHERE medicao_status = 'ativa' AND dono_status = 'realizado') AS ativas_ja_pagas,
         count(*) FILTER (WHERE medicao_status = 'ativa' AND dono_status = 'pendente'
                            AND dono_id <> pagamento_id)                              AS ativas_em_pendente_anterior,
         count(*) FILTER (WHERE medicao_status = 'corrigida')                          AS corrigidas,
         count(*) FILTER (WHERE medicao_status = 'cancelada')                          AS canceladas,
         count(*) FILTER (WHERE medicao_status IN ('pendente', 'pendente_aprovacao'))  AS aguardando_aprovacao,
         coalesce(sum(valor_calculado) FILTER (WHERE medicao_status = 'ativa' AND dono_id = pagamento_id), 0)
                                                                                       AS valor_recalculado,
         coalesce(sum(valor_calculado) FILTER (WHERE medicao_status = 'ativa' AND dono_status = 'realizado'), 0)
                                                                                       AS valor_ja_pago_em_outro
    FROM _aud_base
   GROUP BY 1, 2, 3, 4, 5, 6, 7, 8
),
_aud_classificado AS (
  SELECT a.*,
         a.valor_recalculado - a.valor_registrado AS diferenca,
         CASE
           WHEN a.medicoes_no_periodo = 0                                      THEN '1_SEM_VINCULO'
           WHEN a.ativas_deste_pagamento = 0 AND a.ativas_ja_pagas > 0          THEN '2_TOTALMENTE_JA_PAGO'
           WHEN a.ativas_deste_pagamento = 0 AND a.ativas_em_pendente_anterior > 0 THEN '3_DUPLICADO_DE_PENDENTE'
           WHEN a.ativas_deste_pagamento = 0                                    THEN '4_SO_CORRIGIDAS_CANCELADAS_OU_AGUARDANDO'
           WHEN a.ativas_ja_pagas > 0 OR a.ativas_em_pendente_anterior > 0      THEN '5_PARCIALMENTE_JA_PAGO'
           WHEN a.valor_recalculado <> a.valor_registrado                       THEN '6_VALOR_DIVERGENTE'
           ELSE                                                                      '7_CONSISTENTE'
         END AS situacao,
         concat_ws(', ',
           CASE WHEN a.corrigidas > 0 THEN 'tem medição corrigida' END,
           CASE WHEN a.canceladas > 0 THEN 'tem medição cancelada' END,
           CASE WHEN a.aguardando_aprovacao > 0 THEN 'tem medição aguardando aprovação' END,
           CASE WHEN a.valor_recalculado <> a.valor_registrado THEN 'valor muda na realização' END) AS observacoes
    FROM _aud_pagamento a
)
SELECT situacao, empresa_id, obra_id, pagamento_id, funcionario_id,
       periodo_inicio, periodo_fim, created_at::date AS criado_em,
       medicoes_no_periodo, ativas, ativas_deste_pagamento, ativas_ja_pagas, ativas_em_pendente_anterior,
       corrigidas, canceladas, aguardando_aprovacao,
       valor_registrado, valor_recalculado, diferenca, valor_ja_pago_em_outro, observacoes
  FROM _aud_classificado
 ORDER BY situacao, empresa_id, created_at;

ROLLBACK;

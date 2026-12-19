-- Hotfix P0+P1 — finalização (2026-12-11).
-- D1: correção de medição gera nova versão; só a versão aprovada é paga, e
--     original e corrigida nunca são pagas juntas.
-- D2: leitura de `obra` e `obra_usuario` sem recursão (42P17), com o mesmo
--     isolamento entre empresas e os mesmos alcances por perfil.
-- Usa o seed de teste; tudo em ROLLBACK.
BEGIN;
SELECT plan(67);

-- ─── Dados de apoio (postgres) ──────────────────────────────────────────────
-- Funcionário 1 da Alfa, Obra Norte, Alvenaria (R$ 28,00), janeiro/2028.
INSERT INTO public.medicao (id, obra_id, funcionario_id, servico_id, data, quantidade, valor_calculado, valor_cobranca_calculado, medido_por, status) VALUES
  ('d1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', DATE '2028-01-10', 10, 280.00, 450.00, 'a0000000-0000-4000-8000-000000000011', 'ativa'),
  ('d1000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', DATE '2028-02-10', 2, 56.00, 90.00, 'a0000000-0000-4000-8000-000000000011', 'ativa'),
  ('d1000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', DATE '2028-03-10', 5, 140.00, 225.00, 'a0000000-0000-4000-8000-000000000011', 'ativa');

CREATE TEMP TABLE _v (nome TEXT PRIMARY KEY, id UUID NOT NULL);

-- ═══ D1 — correção gera nova versão ═════════════════════════════════════════
INSERT INTO _v SELECT 'nova', (public.bm_corrigir_medicao(
  'd1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000021', 12,
  'Recontagem no local: eram 12 m²', 'a0000000-0000-4000-8000-000000000011')).id;

SELECT results_eq(
  $$ SELECT status, substitui_id, quantidade, valor_calculado, valor_cobranca_calculado
       FROM public.medicao WHERE id = (SELECT id FROM _v WHERE nome = 'nova') $$,
  $$ VALUES ('pendente_aprovacao'::text, 'd1000000-0000-4000-8000-000000000001'::uuid, 12.00::numeric, 336.00::numeric, 540.00::numeric) $$,
  'D1: a correção cria NOVA versão pendente de aprovação, ligada à original, com valor recalculado');
SELECT results_eq(
  $$ SELECT status, quantidade, valor_calculado FROM public.medicao WHERE id = 'd1000000-0000-4000-8000-000000000001' $$,
  $$ VALUES ('corrigida'::text, 10.00::numeric, 280.00::numeric) $$,
  'D1: a original é preservada (quantidade e valor intactos) e marcada como corrigida');
SELECT is(
  (SELECT count(*)::int FROM public.bm_medicoes_a_pagar('a0000000-0000-4000-8000-000000000021', '2028-01-01', '2028-01-31', 'a0000000-0000-4000-8000-000000000031')),
  0, 'D1: antes da aprovação nenhuma das duas versões aparece para pagamento');
SELECT throws_ok(
  $$ SELECT public.bm_criar_pagamento('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', '2028-01-01', '2028-01-31') $$,
  'P0001', 'BM_SEM_MEDICOES: nenhuma medição ativa no período',
  'D1: versão corrigida NÃO é paga antes da aprovação');

-- pagamento lançado à mão (postgres) só para tentar vínculos diretos
INSERT INTO public.pagamento (id, obra_id, funcionario_id, periodo_inicio, periodo_fim, valor_total, status)
VALUES ('d1000000-0000-4000-8000-000000000090', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', '2028-01-01', '2028-01-31', 0, 'pendente');
SELECT throws_ok(
  $$ INSERT INTO public.pagamento_medicao (pagamento_id, medicao_id, obra_id, funcionario_id, valor)
     SELECT 'd1000000-0000-4000-8000-000000000090', id, 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 336
       FROM _v WHERE nome = 'nova' $$,
  'P0001', 'BM_MEDICAO_NAO_ATIVA: só medição ativa (aprovada) entra em pagamento (RN-004)',
  'D1: nem um vínculo direto paga a versão ainda não aprovada');
UPDATE public.pagamento SET status = 'cancelado', motivo_cancelamento = 'apoio do teste: descartado'
 WHERE id = 'd1000000-0000-4000-8000-000000000090';

-- aprovação (o que a API faz em aprovarMedicao)
SELECT lives_ok(
  $$ UPDATE public.medicao SET status = 'ativa', aprovado_por = 'a0000000-0000-4000-8000-000000000011'
      WHERE id = (SELECT id FROM _v WHERE nome = 'nova') $$,
  'D1: a nova versão é aprovada (pendente_aprovacao → ativa)');

INSERT INTO _v SELECT 'pag', (public.bm_criar_pagamento('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', '2028-01-01', '2028-01-31')).id;
SELECT is(
  (SELECT valor_total FROM public.pagamento WHERE id = (SELECT id FROM _v WHERE nome = 'pag')),
  336.00::numeric, 'D1: depois de aprovada, a versão corrigida é paga (R$ 336,00, não os R$ 280,00 da original)');
SELECT results_eq(
  $$ SELECT medicao_id FROM public.pagamento_medicao WHERE pagamento_id = (SELECT id FROM _v WHERE nome = 'pag') $$,
  $$ SELECT id FROM _v WHERE nome = 'nova' $$,
  'D1: o pagamento leva só a versão corrigida');
SELECT throws_ok(
  $$ INSERT INTO public.pagamento_medicao (pagamento_id, medicao_id, obra_id, funcionario_id, valor)
     VALUES ((SELECT id FROM _v WHERE nome = 'pag'), 'd1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 280) $$,
  'P0001', 'BM_MEDICAO_NAO_ATIVA: só medição ativa (aprovada) entra em pagamento (RN-004)',
  'D1: tentativa de pagar a versão ORIGINAL é recusada pelo banco');
SELECT throws_ok(
  $$ UPDATE public.medicao SET status = 'ativa' WHERE id = 'd1000000-0000-4000-8000-000000000001' $$,
  'P0001', 'BM_MEDICAO_ENCERRADA: medição corrigida não pode ser alterada (RN-044)',
  'D1: a original não volta a ficar ativa — as duas versões nunca ficam pagáveis juntas');
SELECT throws_ok(
  $$ UPDATE public.medicao SET quantidade = 99 WHERE id = 'd1000000-0000-4000-8000-000000000001' $$,
  'P0001', 'BM_MEDICAO_ENCERRADA: medição corrigida não pode ser alterada (RN-044)',
  'D1: a original corrigida é imutável');
SELECT throws_ok(
  $$ SELECT public.bm_corrigir_medicao('d1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000021', 15, 'segunda correção da original', 'a0000000-0000-4000-8000-000000000011') $$,
  'P0001', 'BM_MEDICAO_SUBSTITUIDA: corrija a versão mais recente da medição',
  'D1: a original não pode ser corrigida de novo (só a versão mais recente)');
SELECT throws_ok(
  $$ INSERT INTO public.medicao (obra_id, funcionario_id, servico_id, data, quantidade, valor_calculado, medido_por, status, substitui_id)
     VALUES ('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', DATE '2028-01-10', 11, 308, 'a0000000-0000-4000-8000-000000000011', 'pendente_aprovacao', 'd1000000-0000-4000-8000-000000000001') $$,
  '23505', NULL,
  'D1: uma medição tem no máximo UMA versão seguinte (duas correções paralelas não passam)');
SELECT throws_ok(
  $$ INSERT INTO public.medicao (obra_id, funcionario_id, servico_id, data, quantidade, valor_calculado, medido_por, status, substitui_id)
     VALUES ('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', DATE '2028-03-10', 6, 168, 'a0000000-0000-4000-8000-000000000011', 'ativa', 'd1000000-0000-4000-8000-000000000003') $$,
  'P0001', 'BM_VERSAO_INVALIDA: a nova versão só substitui medição corrigida do mesmo serviço (RN-044)',
  'D1: não se cria versão de medição que não foi corrigida');
-- medição corrigida (à mão) ainda sem versão seguinte, para isolar a FK
INSERT INTO public.medicao (id, obra_id, funcionario_id, servico_id, data, quantidade, valor_calculado, medido_por, status) VALUES
  ('d1000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', DATE '2028-04-10', 1, 28.00, 'a0000000-0000-4000-8000-000000000011', 'ativa');
UPDATE public.medicao SET status = 'corrigida' WHERE id = 'd1000000-0000-4000-8000-000000000004';
SELECT throws_ok(
  $$ INSERT INTO public.medicao (obra_id, funcionario_id, servico_id, data, quantidade, valor_calculado, medido_por, status, substitui_id)
     VALUES ('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000041', DATE '2028-04-10', 2, 56, 'a0000000-0000-4000-8000-000000000011', 'pendente_aprovacao', 'd1000000-0000-4000-8000-000000000004') $$,
  '23503', NULL,
  'D1: a versão não pode trocar de funcionário (FK composta)');

-- histórico completo, nas duas versões
SELECT results_eq(
  $$ SELECT medicao_id = 'd1000000-0000-4000-8000-000000000001', campo_alterado, valor_anterior, valor_novo
       FROM public.medicao_historico
      WHERE medicao_id IN (SELECT medicao_id FROM public.bm_versoes_medicao('d1000000-0000-4000-8000-000000000001'))
      ORDER BY 1 DESC, 2 $$,
  $$ VALUES (true, 'quantidade'::text, '10.000000'::text, '12'::text),
            (true, 'status', 'ativa', 'corrigida'),
            (true, 'substituida_por', 'd1000000-0000-4000-8000-000000000001', (SELECT id::text FROM _v WHERE nome = 'nova')),
            (true, 'valor_calculado', '280.00', '336.00'),
            (false, 'status', '', 'pendente_aprovacao'),
            (false, 'substitui_id', 'd1000000-0000-4000-8000-000000000001', (SELECT id::text FROM _v WHERE nome = 'nova')) $$,
  'D1: histórico completo — 4 registros na original e 2 na nova versão');
SELECT is(
  (SELECT count(DISTINCT motivo)::int FROM public.medicao_historico
    WHERE medicao_id IN (SELECT medicao_id FROM public.bm_versoes_medicao('d1000000-0000-4000-8000-000000000001'))),
  1, 'D1: todos os registros guardam o motivo da correção');
SELECT results_eq(
  $$ SELECT medicao_id, versao FROM public.bm_versoes_medicao((SELECT id FROM _v WHERE nome = 'nova')) $$,
  $$ VALUES ('d1000000-0000-4000-8000-000000000001'::uuid, 1), ((SELECT id FROM _v WHERE nome = 'nova'), 2) $$,
  'D1: a cadeia de versões é recuperável a partir de qualquer versão (1 = original, 2 = corrigida)');

-- versão paga também é imutável
SELECT lives_ok($$ SELECT public.bm_realizar_pagamento((SELECT id FROM _v WHERE nome = 'pag'), 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000014', 'PIX') $$,
  'D1: pagamento da versão corrigida realizado');
SELECT throws_ok(
  $$ SELECT public.bm_corrigir_medicao((SELECT id FROM _v WHERE nome = 'nova'), 'a0000000-0000-4000-8000-000000000021', 13, 'tentativa depois de pago', 'a0000000-0000-4000-8000-000000000011') $$,
  'P0001', 'BM_MEDICAO_JA_PAGA: medição incluída em pagamento realizado não pode ser alterada (RN-043)',
  'D1: versão já paga não pode ser corrigida (o ajuste vai para o próximo período)');

-- correção de medição que estava num pagamento PENDENTE
INSERT INTO _v SELECT 'pag_fev', (public.bm_criar_pagamento('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', '2028-02-01', '2028-02-29')).id;
INSERT INTO _v SELECT 'nova_fev', (public.bm_corrigir_medicao('d1000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000021', 3, 'Faltou uma parede na contagem', 'a0000000-0000-4000-8000-000000000011')).id;
SELECT is(
  (SELECT count(*)::int FROM public.pagamento_medicao WHERE pagamento_id = (SELECT id FROM _v WHERE nome = 'pag_fev') AND vigente),
  0, 'D1: a original corrigida sai do pagamento pendente que a levava');
SELECT throws_ok(
  $$ SELECT public.bm_realizar_pagamento((SELECT id FROM _v WHERE nome = 'pag_fev'), 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000014', 'PIX') $$,
  'P0001', 'BM_SEM_MEDICOES: o pagamento não tem medição ativa a quitar',
  'D1: o pendente não paga a original nem a versão ainda não aprovada');
UPDATE public.medicao SET status = 'ativa' WHERE id = (SELECT id FROM _v WHERE nome = 'nova_fev');
SELECT is(
  (public.bm_realizar_pagamento((SELECT id FROM _v WHERE nome = 'pag_fev'), 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000014', 'PIX')).valor_total,
  84.00::numeric, 'D1: aprovada, a versão corrigida entra no pagamento pendente do período (3 × R$ 28,00)');

-- RN-001: reajuste de preço posterior não vale para a correção
DO $$ BEGIN
  PERFORM public.bm_salvar_servico('a0000000-0000-4000-8000-000000000001',
    'a0000000-0000-4000-8000-000000000021','a0000000-0000-4000-8000-000000000011',
    'a0000000-0000-4000-8000-000000000041','{"valor_pagamento":30,"motivo":"Reajuste de teste"}');
END $$;
SELECT is(
  (public.bm_corrigir_medicao('d1000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000021', 6, 'Recontagem do mês de março', 'a0000000-0000-4000-8000-000000000011')).valor_calculado,
  168.00::numeric, 'D1/RN-001: a correção usa o preço da medição original (6 × R$ 28,00), não o reajustado');
SELECT throws_ok(
  $$ SELECT public.bm_corrigir_medicao('d1000000-0000-4000-8000-000000000099', 'a0000000-0000-4000-8000-000000000021', 6, 'medição inexistente', 'a0000000-0000-4000-8000-000000000011') $$,
  'P0001', 'BM_MEDICAO_NAO_ENCONTRADA', 'D1: medição inexistente');
SELECT throws_ok(
  $$ SELECT public.bm_corrigir_medicao('d1000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000021', 6, 'medição de outra obra', 'a0000000-0000-4000-8000-000000000011') $$,
  'P0001', 'BM_MEDICAO_NAO_ENCONTRADA', 'D1: medição de outra obra (outra empresa) não é encontrada');

-- Correções SUCESSIVAS: original → v2 (corrigida de novo) → v3 (aprovada)
INSERT INTO public.medicao (id, obra_id, funcionario_id, servico_id, data, quantidade, valor_calculado, medido_por, status) VALUES
  ('d1000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', DATE '2028-05-10', 4, 112.00, 'a0000000-0000-4000-8000-000000000011', 'ativa');
INSERT INTO _v SELECT 'v2', (public.bm_corrigir_medicao('d1000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000021', 5, 'Primeira correção: 5 m²', 'a0000000-0000-4000-8000-000000000011')).id;
INSERT INTO _v SELECT 'v3', (public.bm_corrigir_medicao((SELECT id FROM _v WHERE nome = 'v2'), 'a0000000-0000-4000-8000-000000000021', 6, 'Segunda correção: 6 m²', 'a0000000-0000-4000-8000-000000000011')).id;

SELECT results_eq(
  $$ SELECT medicao_id, versao, status FROM public.bm_versoes_medicao('d1000000-0000-4000-8000-000000000005') $$,
  $$ VALUES ('d1000000-0000-4000-8000-000000000005'::uuid, 1, 'corrigida'::text),
            ((SELECT id FROM _v WHERE nome = 'v2'), 2, 'corrigida'),
            ((SELECT id FROM _v WHERE nome = 'v3'), 3, 'pendente_aprovacao') $$,
  'Sucessivas: cadeia original → v2 (corrigida) → v3 (pendente), na ordem');
SELECT is(
  (SELECT substitui_id FROM public.medicao WHERE id = (SELECT id FROM _v WHERE nome = 'v3')),
  (SELECT id FROM _v WHERE nome = 'v2'), 'Sucessivas: v3 substitui v2 (não a original)');
SELECT is(
  (SELECT count(*)::int FROM public.bm_versoes_medicao((SELECT id FROM _v WHERE nome = 'v3'))), 3,
  'Sucessivas: a cadeia inteira é recuperada a partir da última versão');
SELECT is(
  (SELECT count(*)::int FROM public.bm_medicoes_a_pagar('a0000000-0000-4000-8000-000000000021', '2028-05-01', '2028-05-31', 'a0000000-0000-4000-8000-000000000031')),
  0, 'Sucessivas: antes de aprovar v3, nenhuma das três versões é pagável');
SELECT throws_ok(
  $$ UPDATE public.medicao SET status = 'ativa' WHERE id = (SELECT id FROM _v WHERE nome = 'v2') $$,
  'P0001', 'BM_MEDICAO_ENCERRADA: medição corrigida não pode ser alterada (RN-044)',
  'Reativação manual: v2 corrigida NÃO volta a ativa');
SELECT throws_ok(
  $$ UPDATE public.medicao SET status = 'pendente_aprovacao' WHERE id = (SELECT id FROM _v WHERE nome = 'v2') $$,
  'P0001', 'BM_MEDICAO_ENCERRADA: medição corrigida não pode ser alterada (RN-044)',
  'Reativação manual: v2 corrigida NÃO volta para a fila de aprovação');
SELECT throws_ok(
  $$ UPDATE public.medicao SET status = 'ativa' WHERE id = 'd1000000-0000-4000-8000-000000000005' $$,
  'P0001', 'BM_MEDICAO_ENCERRADA: medição corrigida não pode ser alterada (RN-044)',
  'Reativação manual: a original NÃO volta a ativa');
SELECT throws_ok(
  $$ SELECT public.bm_corrigir_medicao((SELECT id FROM _v WHERE nome = 'v2'), 'a0000000-0000-4000-8000-000000000021', 7, 'corrigir v2 de novo', 'a0000000-0000-4000-8000-000000000011') $$,
  'P0001', 'BM_MEDICAO_SUBSTITUIDA: corrija a versão mais recente da medição',
  'Sucessivas: v2 não pode ser corrigida de novo (só a última versão)');

UPDATE public.medicao SET status = 'ativa', aprovado_por = 'a0000000-0000-4000-8000-000000000011' WHERE id = (SELECT id FROM _v WHERE nome = 'v3');
INSERT INTO _v SELECT 'pag_mai', (public.bm_criar_pagamento('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', '2028-05-01', '2028-05-31')).id;
SELECT is(
  (SELECT valor_total FROM public.pagamento WHERE id = (SELECT id FROM _v WHERE nome = 'pag_mai')),
  168.00::numeric, 'Sucessivas: só a última versão aprovada é paga (6 × R$ 28,00 = R$ 168,00)');
SELECT results_eq(
  $$ SELECT medicao_id FROM public.pagamento_medicao WHERE pagamento_id = (SELECT id FROM _v WHERE nome = 'pag_mai') $$,
  $$ SELECT id FROM _v WHERE nome = 'v3' $$,
  'Sucessivas: o pagamento leva só v3 — nem a original nem v2');
SELECT throws_ok(
  $$ SELECT public.bm_criar_pagamento('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', '2028-05-01', '2028-05-31') $$,
  'P0001', 'BM_MEDICOES_JA_PAGAS: todas as medições ativas do período já estão em outro pagamento',
  'Sucessivas: um segundo pagamento do período é recusado');
SELECT is(
  (SELECT count(*)::int FROM public.medicao_historico
    WHERE medicao_id IN (SELECT medicao_id FROM public.bm_versoes_medicao('d1000000-0000-4000-8000-000000000005'))),
  12, 'Sucessivas: histórico completo — 4 (original) + 2+4 (v2) + 2 (v3)');

-- só a API corrige
SELECT ok(NOT has_function_privilege('authenticated', 'public.bm_corrigir_medicao(uuid,uuid,numeric,text,uuid)', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'public.bm_corrigir_medicao(uuid,uuid,numeric,text,uuid)', 'EXECUTE')
      AND NOT has_function_privilege('authenticated', 'public.bm_versoes_medicao(uuid)', 'EXECUTE'),
  'D1: anon e authenticated não executam as funções de versão');
SELECT ok(has_function_privilege('service_role', 'public.bm_corrigir_medicao(uuid,uuid,numeric,text,uuid)', 'EXECUTE'),
  'D1: a API (service_role) executa a correção');

-- ═══ D2 — obra / obra_usuario sem recursão ══════════════════════════════════
-- FUNCIONARIO da Alfa com login de usuário (o seed de teste não tem um)
INSERT INTO auth.users (instance_id, id, aud, role, email)
VALUES ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000016', 'authenticated', 'authenticated', 'funcionario.alfa@teste.local');
INSERT INTO public.usuario (id, empresa_id, nome, perfil, email)
VALUES ('a0000000-0000-4000-8000-000000000016', 'a0000000-0000-4000-8000-000000000001', 'Funcionário Usuário Alfa (TESTE)', 'FUNCIONARIO', 'funcionario.alfa@teste.local');

CREATE TEMP TABLE _leitura (perfil TEXT, obras INT, vinculos INT, obras_beta INT, vinculos_beta INT);
GRANT ALL ON _leitura TO authenticated;

CREATE FUNCTION pg_temp.ler(p_perfil TEXT, p_uid UUID) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL role authenticated';
  INSERT INTO _leitura VALUES (
    p_perfil,
    (SELECT count(*) FROM public.obra),
    (SELECT count(*) FROM public.obra_usuario),
    (SELECT count(*) FROM public.obra WHERE empresa_id = 'b0000000-0000-4000-8000-000000000001'),
    (SELECT count(*) FROM public.obra_usuario WHERE obra_id = 'b0000000-0000-4000-8000-000000000021'));
  EXECUTE 'RESET role';
END;
$$;

SELECT lives_ok($$ SELECT pg_temp.ler('GESTOR', 'a0000000-0000-4000-8000-000000000011') $$,      'D2: GESTOR lê obra e obra_usuario sem 42P17');
SELECT lives_ok($$ SELECT pg_temp.ler('ENGENHEIRO', 'a0000000-0000-4000-8000-000000000012') $$,  'D2: ENGENHEIRO lê obra e obra_usuario sem 42P17');
SELECT lives_ok($$ SELECT pg_temp.ler('FUNCIONARIO', 'a0000000-0000-4000-8000-000000000016') $$, 'D2: FUNCIONARIO lê obra e obra_usuario sem 42P17');
SELECT lives_ok($$ SELECT pg_temp.ler('COMPRAS', 'a0000000-0000-4000-8000-000000000015') $$,     'D2: COMPRAS lê obra e obra_usuario sem 42P17');
SELECT lives_ok($$ SELECT pg_temp.ler('FINANCEIRO', 'a0000000-0000-4000-8000-000000000014') $$,  'D2: FINANCEIRO lê obra e obra_usuario sem 42P17');

SELECT results_eq(
  $$ SELECT perfil, obras, vinculos, obras_beta, vinculos_beta FROM _leitura ORDER BY perfil $$,
  $$ VALUES ('COMPRAS'::text,     0, 2, 0, 0),
            ('ENGENHEIRO',        1, 2, 0, 0),
            ('FINANCEIRO',        2, 2, 0, 0),
            ('FUNCIONARIO',       0, 2, 0, 0),
            ('GESTOR',            2, 2, 0, 0) $$,
  'D2: alcances preservados por perfil e ZERO linha da Beta para os 5 perfis da Alfa');

-- Engenheiro da Alfa enxerga exatamente a obra vinculada
SELECT set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-000000000012", "role": "authenticated"}', true);
SET LOCAL role authenticated;
SELECT results_eq($$ SELECT id FROM public.obra $$, $$ VALUES ('a0000000-0000-4000-8000-000000000021'::uuid) $$,
  'D2: ENGENHEIRO vê só a obra vinculada (Norte)');
RESET role;

-- Beta no sentido inverso
SELECT set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-000000000011", "role": "authenticated"}', true);
SET LOCAL role authenticated;
SELECT is((SELECT count(*)::int FROM public.obra WHERE empresa_id <> 'b0000000-0000-4000-8000-000000000001'), 0, 'D2: GESTOR Beta não vê obra da Alfa');
SELECT is((SELECT count(*)::int FROM public.obra_usuario WHERE obra_id IN ('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000022')), 0, 'D2: GESTOR Beta não vê vínculo da Alfa');
SELECT is((SELECT count(*)::int FROM public.obra), 1, 'D2: GESTOR Beta vê a própria obra');
SELECT ok(NOT public.bm_obra_da_minha_empresa('a0000000-0000-4000-8000-000000000021'), 'D2: a função auxiliar responde falso para obra de outra empresa');
SELECT ok(public.bm_obra_da_minha_empresa('b0000000-0000-4000-8000-000000000021'), 'D2: e verdadeiro para obra da própria empresa');
RESET role;

-- Vínculo indevido (gravado à força) do engenheiro da Alfa numa obra da Beta:
-- nem a obra nem as medições da Beta aparecem (empresa conferida em todo caminho).
INSERT INTO public.obra_usuario (obra_id, usuario_id) VALUES ('b0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000012');
SELECT set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-000000000012", "role": "authenticated"}', true);
SET LOCAL role authenticated;
SELECT is((SELECT count(*)::int FROM public.obra WHERE empresa_id = 'b0000000-0000-4000-8000-000000000001'), 0,
  'D2: vínculo cruzado forçado NÃO expõe a obra da Beta');
SELECT is((SELECT count(*)::int FROM public.medicao WHERE obra_id = 'b0000000-0000-4000-8000-000000000021'), 0,
  'D2: vínculo cruzado forçado NÃO expõe medições da Beta (obra_vinculada confere a empresa)');
SELECT is((SELECT count(*)::int FROM public.servico WHERE obra_id = 'b0000000-0000-4000-8000-000000000021'), 0,
  'D2: vínculo cruzado forçado NÃO expõe serviços da Beta');
SELECT ok(NOT public.bm_vinculado_a_obra('b0000000-0000-4000-8000-000000000021'),
  'D2: bm_vinculado_a_obra ignora o vínculo com obra de outra empresa');
RESET role;

-- anon: nada
SET LOCAL role anon;
RESET request.jwt.claims;
SELECT throws_ok($$ SELECT count(*) FROM public.obra $$, '42501', NULL, 'D2: anon não lê obra');
SELECT throws_ok($$ SELECT count(*) FROM public.obra_usuario $$, '42501', NULL, 'D2: anon não lê obra_usuario');
RESET role;

-- Funções auxiliares: SECURITY DEFINER com search_path fixo e execução mínima
SELECT is(
  (SELECT string_agg(proname || ' ' || prosecdef || ' ' || array_to_string(proconfig, ';'), ' | ' ORDER BY proname)
     FROM pg_proc WHERE pronamespace = 'public'::regnamespace
      AND proname IN ('bm_obra_da_minha_empresa', 'bm_vinculado_a_obra', 'obra_vinculada')),
  'bm_obra_da_minha_empresa true search_path=pg_catalog, public | bm_vinculado_a_obra true search_path=pg_catalog, public | obra_vinculada true search_path=pg_catalog, public',
  'D2: funções auxiliares são SECURITY DEFINER com search_path fixo');
SELECT ok(NOT has_function_privilege('anon', 'public.bm_obra_da_minha_empresa(uuid)', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'public.bm_vinculado_a_obra(uuid)', 'EXECUTE'),
  'D2: anon não executa as funções auxiliares');
SELECT ok(has_function_privilege('authenticated', 'public.bm_obra_da_minha_empresa(uuid)', 'EXECUTE')
      AND has_function_privilege('authenticated', 'public.bm_vinculado_a_obra(uuid)', 'EXECUTE'),
  'D2: authenticated executa (as políticas rodam como o usuário)');
SELECT is(
  (SELECT count(*)::int FROM pg_proc p
    WHERE p.oid IN ('public.bm_obra_da_minha_empresa(uuid)'::regprocedure, 'public.bm_vinculado_a_obra(uuid)'::regprocedure)
      AND p.provolatile = 's' AND p.prorettype = 'boolean'::regtype AND p.pronargs = 1),
  2, 'D2: as auxiliares são STABLE, devolvem só boolean e recebem só a obra (identidade vem de auth.uid())');
SELECT is(
  (SELECT count(*)::int FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('obra', 'obra_usuario')
      AND (qual ~ 'FROM obra_usuario' OR qual ~ 'FROM obra\M')),
  0, 'D2: nenhuma política de obra/obra_usuario consulta a outra tabela diretamente');
SELECT is(
  (SELECT count(*)::int FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('obra', 'obra_usuario')
      AND roles <> '{authenticated}'),
  0, 'D2: as políticas de obra/obra_usuario valem só para authenticated');

SELECT throws_ok(
  $$ UPDATE public.servico_preco_historico SET motivo='Troca' WHERE servico_id='a0000000-0000-4000-8000-000000000041' $$,
  'P0001', 'HISTORICO_IMUTAVEL', 'Reajuste registrado não pode ser reescrito');
SELECT throws_ok(
  $$ DELETE FROM public.servico_preco_historico WHERE servico_id='a0000000-0000-4000-8000-000000000041' $$,
  'P0001', 'HISTORICO_IMUTAVEL', 'Histórico de preços não pode ser apagado');
SELECT is(
  (SELECT valor_calculado FROM public.medicao WHERE id='d1000000-0000-4000-8000-000000000003'),
  140.00::numeric, 'Reajuste não altera valor original medido');
SELECT * FROM finish();
ROLLBACK;

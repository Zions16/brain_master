-- Hotfix de segurança (2026-12-10).
-- P0: nenhum papel de cliente (anon, authenticated) escreve direto nas tabelas;
--     a leitura sob RLS e a escrita da API (service_role) continuam.
-- P1: o mesmo trabalho (medição) não entra em dois pagamentos vigentes.
-- Usa o seed de teste; tudo em ROLLBACK.
BEGIN;
SELECT plan(48);

-- ─── Dados de apoio (postgres) ──────────────────────────────────────────────
-- Medições de janeiro/2027 do funcionário 1 da Alfa (Obra Norte), sem pagamento.
INSERT INTO public.medicao (id, obra_id, funcionario_id, servico_id, data, quantidade, valor_calculado, medido_por, status) VALUES
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', DATE '2027-01-05', 1, 100.00, 'a0000000-0000-4000-8000-000000000011', 'ativa'),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', DATE '2027-01-12', 1, 200.00, 'a0000000-0000-4000-8000-000000000011', 'ativa'),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', DATE '2027-01-20', 1, 300.00, 'a0000000-0000-4000-8000-000000000011', 'ativa');

CREATE TEMP TABLE _p (nome TEXT PRIMARY KEY, id UUID NOT NULL);
GRANT ALL ON _p TO service_role;

-- ═══ P0 — authenticated (gestor da Alfa com sessão própria do Supabase) ═════
SET LOCAL role authenticated;
SET LOCAL request.jwt.claims = '{"sub": "a0000000-0000-4000-8000-000000000011", "role": "authenticated"}';

SELECT throws_ok(
  $$ INSERT INTO public.medicao (obra_id, funcionario_id, servico_id, quantidade, valor_calculado, medido_por, status)
     VALUES ('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', 1, 987654.32, 'a0000000-0000-4000-8000-000000000011', 'ativa') $$,
  '42501', NULL, 'P0: gestor NÃO insere medição direto (antes gravava valor livre)');
SELECT throws_ok(
  $$ UPDATE public.medicao SET valor_calculado = 1 WHERE obra_id = 'a0000000-0000-4000-8000-000000000021' $$,
  '42501', NULL, 'P0: gestor NÃO altera medição direto (antes alterava sem histórico)');
SELECT throws_ok(
  $$ DELETE FROM public.medicao WHERE id = 'a0000000-0000-4000-8000-000000000051' $$,
  '42501', NULL, 'P0: gestor NÃO apaga medição');
SELECT throws_ok(
  $$ INSERT INTO public.medicao_historico (medicao_id, alterado_por, campo_alterado, valor_anterior, valor_novo, motivo)
     VALUES ('a0000000-0000-4000-8000-000000000051', 'a0000000-0000-4000-8000-000000000011', 'quantidade', '10', '1', 'histórico forjado direto no banco') $$,
  '42501', NULL, 'P0: gestor NÃO grava histórico direto');
SELECT throws_ok(
  $$ DELETE FROM public.obra_usuario $$,
  '42501', NULL, 'P0: gestor NÃO desvincula engenheiro direto');
SELECT throws_ok(
  $$ UPDATE public.pagamento SET valor_total = 1 WHERE id = 'a0000000-0000-4000-8000-000000000062' $$,
  '42501', NULL, 'P0: gestor NÃO altera pagamento direto');
SELECT throws_ok(
  $$ INSERT INTO public.obra (empresa_id, nome) VALUES ('a0000000-0000-4000-8000-000000000001', 'Obra direta') $$,
  '42501', NULL, 'P0: gestor NÃO cria obra direto');
SELECT throws_ok(
  $$ UPDATE public.servico SET valor_pagamento = 999 WHERE id = 'a0000000-0000-4000-8000-000000000041' $$,
  '42501', NULL, 'P0: gestor NÃO altera preço de serviço direto');
SELECT throws_ok(
  $$ UPDATE public.funcionario SET valor_base = 999 WHERE id = 'a0000000-0000-4000-8000-000000000031' $$,
  '42501', NULL, 'P0: gestor NÃO altera funcionário direto');
SELECT throws_ok(
  $$ TRUNCATE public.empresa CASCADE $$,
  '42501', NULL, 'P0: authenticated NÃO trunca tabela');
-- Privilégio de função conferido por catálogo: na imagem local do Supabase
-- (17.6.1.106), chamar uma função negada a partir de uma sessão postgres com
-- SET ROLE derruba o servidor. Pela API REST real o mesmo pedido volta 403
-- (provado no teste de integração pagamentos-hotfix.test.ts).
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.bm_criar_pagamento(uuid,uuid,date,date,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.bm_realizar_pagamento(uuid,uuid,uuid,text,date,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.bm_criar_pagamento(uuid,uuid,date,date,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.bm_medicoes_a_pagar(uuid,date,date,uuid)', 'EXECUTE'),
  'P0: anon/authenticated NÃO executam as funções de pagamento');
SELECT throws_ok(
  $$ SELECT * FROM public.pagamento_medicao $$,
  '42501', NULL, 'P0: vínculo medição→pagamento é invisível para o cliente');

-- Leitura sob RLS preservada e isolada
SELECT ok(
  (SELECT count(*) FROM public.medicao WHERE obra_id = 'a0000000-0000-4000-8000-000000000021') > 0,
  'Leitura preservada: gestor da Alfa lê as medições da própria obra');
SELECT is(
  (SELECT count(*)::int FROM public.medicao WHERE obra_id = 'b0000000-0000-4000-8000-000000000021'),
  0, 'Isolamento preservado: gestor da Alfa não lê medição da Beta');

-- Financeiro: também sem escrita
SET LOCAL request.jwt.claims = '{"sub": "a0000000-0000-4000-8000-000000000014", "role": "authenticated"}';
SELECT throws_ok(
  $$ INSERT INTO public.pagamento (obra_id, funcionario_id, periodo_inicio, periodo_fim, valor_total, status)
     VALUES ('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', DATE '2027-01-01', DATE '2027-01-31', 555555.55, 'pendente') $$,
  '42501', NULL, 'P0: financeiro NÃO cria pagamento direto com valor livre');
SELECT ok(
  (SELECT count(*) FROM public.pagamento WHERE obra_id = 'a0000000-0000-4000-8000-000000000021') > 0,
  'Leitura preservada: financeiro lê os pagamentos da empresa');

-- anon (chave pública, sem sessão)
RESET request.jwt.claims;
SET LOCAL role anon;
SELECT throws_ok($$ SELECT id FROM public.medicao $$, '42501', NULL, 'P0: anon não lê medição');
SELECT throws_ok(
  $$ INSERT INTO public.obra_usuario (obra_id, usuario_id) VALUES ('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000013') $$,
  '42501', NULL, 'P0: anon não escreve');

RESET role;

-- Varreduras: valem para qualquer tabela, inclusive as que vierem depois
SELECT is(
  (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     CROSS JOIN (VALUES ('anon'), ('authenticated')) r(papel)
     CROSS JOIN (VALUES ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) p(priv)
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm')
      AND has_table_privilege(r.papel, c.oid, p.priv)),
  0, 'P0: nenhuma tabela pública aceita escrita de anon/authenticated');
SELECT is(
  (SELECT count(*)::int FROM pg_policies WHERE schemaname = 'public' AND cmd <> 'SELECT'),
  0, 'P0: nenhuma política de escrita restante');
SELECT is(
  (SELECT count(*)::int FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity),
  0, 'RLS ligado em todas as tabelas públicas');

CREATE TABLE public._tabela_nova_hotfix (id int);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public._tabela_nova_hotfix', 'INSERT')
  AND NOT has_table_privilege('anon', 'public._tabela_nova_hotfix', 'SELECT'),
  'P0: tabela nova já nasce sem escrita de authenticated e sem leitura de anon');

-- service_role (a API) continua escrevendo
SET LOCAL role service_role;
SELECT lives_ok(
  $$ UPDATE public.obra SET nome = nome WHERE id = 'a0000000-0000-4000-8000-000000000021' $$,
  'API (service_role) continua atualizando obra');
SELECT lives_ok(
  $$ INSERT INTO public.medicao (id, obra_id, funcionario_id, servico_id, data, quantidade, valor_calculado, medido_por, status)
     VALUES ('c0000000-0000-4000-8000-000000000009', 'a0000000-0000-4000-8000-000000000022', 'a0000000-0000-4000-8000-000000000033', 'a0000000-0000-4000-8000-000000000042', DATE '2027-03-01', 1, 14.00, 'a0000000-0000-4000-8000-000000000011', 'ativa') $$,
  'API (service_role) continua registrando medição');

-- ═══ P1 — identidade do pagamento (service_role, como a API) ═══════════════

INSERT INTO _p SELECT 'P1', p.id FROM public.bm_criar_pagamento(
  'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', DATE '2027-01-01', DATE '2027-01-15') p;
SELECT is(
  (SELECT valor_total FROM public.pagamento WHERE id = (SELECT id FROM _p WHERE nome = 'P1')),
  300.00::numeric, 'P1: 1ª quinzena = medições de 05 e 12 (100 + 200)');

SELECT throws_like(
  $$ SELECT * FROM public.bm_criar_pagamento('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', DATE '2027-01-01', DATE '2027-01-15') $$,
  '%BM_MEDICOES_JA_PAGAS%', 'P1: repetir a mesma requisição NÃO cria 2º pagamento');
SELECT throws_like(
  $$ SELECT * FROM public.bm_criar_pagamento('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', DATE '2027-01-01', DATE '2027-01-12') $$,
  '%BM_MEDICOES_JA_PAGAS%', 'P1: período contido no já pago é recusado');

INSERT INTO _p SELECT 'P2', p.id FROM public.bm_criar_pagamento(
  'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', DATE '2027-01-10', DATE '2027-01-31') p;
SELECT is(
  (SELECT valor_total FROM public.pagamento WHERE id = (SELECT id FROM _p WHERE nome = 'P2')),
  300.00::numeric, 'P1: período PARCIALMENTE sobreposto leva só a medição nova (dia 20), não a do dia 12');

SELECT throws_like(
  $$ SELECT * FROM public.bm_criar_pagamento('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', DATE '2027-01-01', DATE '2027-01-31') $$,
  '%BM_MEDICOES_JA_PAGAS%', 'P1: período TOTALMENTE sobreposto, sem medição nova, é recusado');

-- Pagamento por etapas legítimo: medição nova no mesmo período
RESET role;
INSERT INTO public.medicao (id, obra_id, funcionario_id, servico_id, data, quantidade, valor_calculado, medido_por, status) VALUES
  ('c0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', DATE '2027-01-25', 1, 40.00, 'a0000000-0000-4000-8000-000000000011', 'ativa');
SET LOCAL role service_role;
INSERT INTO _p SELECT 'P3', p.id FROM public.bm_criar_pagamento(
  'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', DATE '2027-01-01', DATE '2027-01-31') p;
SELECT is(
  (SELECT valor_total FROM public.pagamento WHERE id = (SELECT id FROM _p WHERE nome = 'P3')),
  40.00::numeric, 'P1: pagamento legítimo de etapa (só a medição ainda não paga) é aceito');

SELECT throws_like(
  $$ SELECT * FROM public.bm_criar_pagamento('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', DATE '2027-06-01', DATE '2027-06-30') $$,
  '%BM_SEM_MEDICOES%', 'P1: período sem medição é recusado');
SELECT throws_like(
  $$ SELECT * FROM public.bm_criar_pagamento('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', DATE '2027-01-31', DATE '2027-01-01') $$,
  '%BM_PERIODO_INVALIDO%', 'P1: período invertido é recusado');
SELECT is(
  (SELECT count(*)::int FROM public.bm_medicoes_a_pagar('a0000000-0000-4000-8000-000000000021', DATE '2027-01-01', DATE '2027-01-31')),
  0, 'P1: prévia não mostra medição já incluída em pagamento');

-- Cancelamento libera as medições
UPDATE public.pagamento SET status = 'cancelado', motivo_cancelamento = 'lançado errado'
 WHERE id = (SELECT id FROM _p WHERE nome = 'P1');
SELECT is(
  (SELECT count(*)::int FROM public.pagamento_medicao WHERE pagamento_id = (SELECT id FROM _p WHERE nome = 'P1') AND vigente),
  0, 'P1: pagamento cancelado deixa de segurar as medições');
INSERT INTO _p SELECT 'P4', p.id FROM public.bm_criar_pagamento(
  'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', DATE '2027-01-01', DATE '2027-01-15') p;
SELECT is(
  (SELECT valor_total FROM public.pagamento WHERE id = (SELECT id FROM _p WHERE nome = 'P4')),
  300.00::numeric, 'P1: depois do cancelamento as mesmas medições podem ser pagas uma vez');

-- Realização
SELECT is(
  (SELECT status || ' ' || valor_total FROM public.bm_realizar_pagamento(
     (SELECT id FROM _p WHERE nome = 'P4'), 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000014', 'PIX')),
  'realizado 300.00', 'P1: realização confirma o valor das medições vinculadas');
SELECT throws_like(
  $$ SELECT * FROM public.bm_realizar_pagamento((SELECT id FROM _p WHERE nome = 'P4'), 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000014', 'PIX') $$,
  '%BM_PAGAMENTO_JA_REALIZADO%', 'P1: realizar duas vezes é recusado');
SELECT throws_like(
  $$ SELECT * FROM public.bm_realizar_pagamento((SELECT id FROM _p WHERE nome = 'P1'), 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000014', 'PIX') $$,
  '%BM_PAGAMENTO_CANCELADO%', 'P1: pagamento cancelado não pode ser reaproveitado');
SELECT throws_like(
  $$ SELECT * FROM public.bm_realizar_pagamento((SELECT id FROM _p WHERE nome = 'P4'), 'b0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000014', 'PIX') $$,
  '%BM_PAGAMENTO_NAO_ENCONTRADO%', 'P1: pagamento só é realizado na própria obra');
SELECT throws_like(
  $$ UPDATE public.pagamento SET status = 'cancelado' WHERE id = (SELECT id FROM _p WHERE nome = 'P4') $$,
  '%RN-041%', 'P1: pagamento realizado não volta a ser cancelado (liberaria as medições)');

-- Medição paga fica congelada
SELECT throws_like(
  $$ UPDATE public.medicao SET quantidade = 2, valor_calculado = 200 WHERE id = 'c0000000-0000-4000-8000-000000000001' $$,
  '%BM_MEDICAO_JA_PAGA%', 'P1: medição de pagamento realizado não muda de valor');
SELECT throws_like(
  $$ UPDATE public.medicao SET status = 'cancelada' WHERE id = 'c0000000-0000-4000-8000-000000000001' $$,
  '%BM_MEDICAO_JA_PAGA%', 'P1: medição paga não é cancelada (seria relançada e paga de novo)');

-- Garantia física (independe da função e da trava)
SELECT throws_ok(
  $$ INSERT INTO public.pagamento_medicao (pagamento_id, medicao_id, obra_id, funcionario_id, valor)
     VALUES ((SELECT id FROM _p WHERE nome = 'P3'), 'c0000000-0000-4000-8000-000000000001',
             'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 100) $$,
  '23505', NULL, 'P1: índice único recusa a mesma medição em 2 pagamentos vigentes');
SELECT throws_ok(
  $$ INSERT INTO public.pagamento_medicao (pagamento_id, medicao_id, obra_id, funcionario_id, valor)
     VALUES ((SELECT id FROM _p WHERE nome = 'P3'), 'a0000000-0000-4000-8000-000000000052',
             'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 140) $$,
  '23503', NULL, 'P1: medição de outro funcionário não entra no pagamento');
SELECT throws_like(
  $$ DELETE FROM public.pagamento_medicao WHERE pagamento_id = (SELECT id FROM _p WHERE nome = 'P4') $$,
  '%RN-042%', 'P1: vínculo de pagamento não é apagado');

-- Medição que sai de "ativa" sai do pagamento pendente
UPDATE public.medicao SET status = 'cancelada' WHERE id = 'c0000000-0000-4000-8000-000000000003';
SELECT is(
  (SELECT count(*)::int FROM public.pagamento_medicao WHERE pagamento_id = (SELECT id FROM _p WHERE nome = 'P2') AND vigente),
  0, 'P1: medição cancelada sai do pagamento pendente');
SELECT throws_like(
  $$ SELECT * FROM public.bm_realizar_pagamento((SELECT id FROM _p WHERE nome = 'P2'), 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000014', 'PIX') $$,
  '%BM_SEM_MEDICOES%', 'P1: pagamento pendente sem medição ativa não é realizado');

-- Comportamento mantido: medição aprovada depois do lançamento entra na realização
RESET role;
INSERT INTO public.medicao (id, obra_id, funcionario_id, servico_id, data, quantidade, valor_calculado, medido_por, status) VALUES
  ('c0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041', DATE '2027-01-28', 1, 60.00, 'a0000000-0000-4000-8000-000000000011', 'ativa');
SET LOCAL role service_role;
SELECT is(
  (SELECT valor_total FROM public.bm_realizar_pagamento(
     (SELECT id FROM _p WHERE nome = 'P3'), 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000014', 'PIX')),
  100.00::numeric, 'P1: realização inclui medição nova do período ainda não paga (40 + 60)');

SELECT * FROM finish();
ROLLBACK;

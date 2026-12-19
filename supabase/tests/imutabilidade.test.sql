-- Sprint 1 · S7 — tenta violar RN-002, RN-040 e RN-041 diretamente no banco.
-- Usa o seed de teste (supabase/seeds/seed_teste.sql). Tudo roda numa
-- transação com ROLLBACK: nada fica gravado.
BEGIN;
SELECT plan(14);

-- ── Como o dono das tabelas (postgres) ────────────────────────────────────────
SELECT throws_ok(
  $$ DELETE FROM public.medicao WHERE id = 'a0000000-0000-4000-8000-000000000051' $$,
  'P0001', NULL, 'RN-002: postgres não apaga medição');

SELECT throws_ok(
  $$ TRUNCATE public.medicao CASCADE $$,
  'P0001', NULL, 'RN-002: TRUNCATE em medicao é bloqueado');

SELECT throws_ok(
  $$ UPDATE public.medicao_historico SET motivo = 'adulterado' $$,
  'P0001', NULL, 'RN-040: postgres não altera histórico');

SELECT throws_ok(
  $$ DELETE FROM public.medicao_historico $$,
  'P0001', NULL, 'RN-040: postgres não apaga histórico');

SELECT throws_ok(
  $$ UPDATE public.pagamento SET valor_total = 1 WHERE id = 'a0000000-0000-4000-8000-000000000061' $$,
  'P0001', NULL, 'RN-041: postgres não altera pagamento realizado');

SELECT throws_ok(
  $$ UPDATE public.pagamento SET status = 'pendente' WHERE id = 'a0000000-0000-4000-8000-000000000061' $$,
  'P0001', NULL, 'RN-041: pagamento realizado não volta para pendente');

SELECT throws_ok(
  $$ DELETE FROM public.pagamento WHERE id = 'a0000000-0000-4000-8000-000000000061' $$,
  'P0001', NULL, 'RN-041: postgres não apaga pagamento realizado');

-- ── Como service_role (a chave que a API usa e que ignora RLS) ────────────────
SET LOCAL ROLE service_role;

SELECT throws_ok(
  $$ DELETE FROM public.medicao WHERE id = 'b0000000-0000-4000-8000-000000000051' $$,
  'P0001', NULL, 'RN-002: service_role não apaga medição');

SELECT throws_ok(
  $$ UPDATE public.medicao_historico SET valor_novo = 'x' $$,
  'P0001', NULL, 'RN-040: service_role não altera histórico');

SELECT throws_ok(
  $$ UPDATE public.pagamento SET observacao = 'x' WHERE id = 'b0000000-0000-4000-8000-000000000061' $$,
  'P0001', NULL, 'RN-041: service_role não altera pagamento realizado');

-- ── Controles positivos: o fluxo normal continua permitido ────────────────────
SELECT lives_ok(
  $$ UPDATE public.medicao SET status = 'cancelada' WHERE id = 'a0000000-0000-4000-8000-000000000052' $$,
  'Cancelar medição (UPDATE de status) continua permitido');

SELECT lives_ok(
  $$ INSERT INTO public.medicao_historico (medicao_id, alterado_por, campo_alterado, valor_anterior, valor_novo, motivo)
     VALUES ('a0000000-0000-4000-8000-000000000052', 'a0000000-0000-4000-8000-000000000011', 'status', 'ativa', 'cancelada', 'Cancelada no teste de imutabilidade') $$,
  'Inserir no histórico continua permitido');

SELECT lives_ok(
  $$ UPDATE public.pagamento SET status = 'realizado', data_pagamento = DATE '2026-11-10'
     WHERE id = 'a0000000-0000-4000-8000-000000000062' $$,
  'Pagamento pendente pode ser marcado como realizado');

SELECT throws_ok(
  $$ UPDATE public.pagamento SET valor_total = 1 WHERE id = 'a0000000-0000-4000-8000-000000000062' $$,
  'P0001', NULL, 'Depois de realizado, o mesmo pagamento fica imutável');

SELECT * FROM finish();
ROLLBACK;

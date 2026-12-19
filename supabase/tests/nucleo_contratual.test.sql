-- Núcleo contratual (2026-12-10): integridade entre empresas, precisão, imutabilidade,
-- histórico e RLS. Usa o seed de teste + dados criados aqui; tudo em ROLLBACK.
BEGIN;
SELECT plan(51);

-- ── Dados (como postgres) ─────────────────────────────────────────────────────
-- Alfa: gestor a..11, obras Norte a..21 e Sul a..22 · Beta: gestor b..11, obra b..21
INSERT INTO public.arquivo (id, empresa_id, nome_original, formato, tamanho, sha256, enviado_por) VALUES
  ('c0000000-0000-4000-8000-000000000a01', 'a0000000-0000-4000-8000-000000000001', 'boletim.xlsx', 'xlsx', 1000, repeat('a', 64), 'a0000000-0000-4000-8000-000000000011');
INSERT INTO public.importacao (id, empresa_id, arquivo_id, tipo_documento, analise, versao_analisador, pronto_para_aprovar, criado_por) VALUES
  ('c0000000-0000-4000-8000-000000000a02', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000a01', 'boletim_medicao', '{"segredo":"valores do documento"}', 'b1', false, 'a0000000-0000-4000-8000-000000000011');
INSERT INTO public.cliente (id, empresa_id, razao_social, documento, criado_por, atualizado_por) VALUES
  ('c0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000001', 'Cliente Alfa Ltda', '11111111000111', 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011'),
  ('c0000000-0000-4000-8000-000000000012', 'b0000000-0000-4000-8000-000000000001', 'Cliente Beta Ltda', '22222222000122', 'b0000000-0000-4000-8000-000000000011', 'b0000000-0000-4000-8000-000000000011');
INSERT INTO public.contrato (id, empresa_id, obra_id, cliente_id, numero, origem_importacao_id, origem, criado_por, atualizado_por) VALUES
  ('c0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000011', 'CT-1',
   'c0000000-0000-4000-8000-000000000a02', '{"aba":"1ª MED ","celula":"I2"}', 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011'),
  ('c0000000-0000-4000-8000-000000000022', 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000012', 'CT-1',
   NULL, NULL, 'b0000000-0000-4000-8000-000000000011', 'b0000000-0000-4000-8000-000000000011');
INSERT INTO public.local (id, empresa_id, obra_id, tipo, nome, criado_por, atualizado_por) VALUES
  ('c0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000021', 'bloco', 'BLOCO A', 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011'),
  ('c0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000022', 'bloco', 'BLOCO SUL', 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011');
INSERT INTO public.contrato_item (id, empresa_id, contrato_id, obra_id, local_id, codigo_origem, descricao, unidade, quantidade_contratada, preco_unitario, origem, criado_por, atualizado_por) VALUES
  ('c0000000-0000-4000-8000-000000000041', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000031',
   '1', 'Drywall estrutura', 'M2', 9493.373, 21.0951107480, '{"aba":"1ª MED ","linha":10}', 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011'),
  ('c0000000-0000-4000-8000-000000000042', 'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000022', 'b0000000-0000-4000-8000-000000000021', NULL,
   '1', 'Pintura', 'M2', 1000, 30, NULL, 'b0000000-0000-4000-8000-000000000011', 'b0000000-0000-4000-8000-000000000011');
INSERT INTO public.boletim_medicao (id, empresa_id, contrato_id, numero, criado_por, atualizado_por) VALUES
  ('c0000000-0000-4000-8000-000000000051', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000021', 1, 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011'),
  ('c0000000-0000-4000-8000-000000000052', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000021', 2, 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011');
INSERT INTO public.documento_fiscal (id, empresa_id, chave_acesso, numero, data_emissao, prestador_documento, valor_servico, criado_por, atualizado_por) VALUES
  ('c0000000-0000-4000-8000-000000000061', 'a0000000-0000-4000-8000-000000000001', repeat('1', 50), '12', '2026-12-01', '11111111000111', 1000.00, 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011');

-- ── Precisão (decisão D1) ─────────────────────────────────────────────────────
SELECT is((SELECT preco_unitario::text FROM public.contrato_item WHERE id = 'c0000000-0000-4000-8000-000000000041'),
  '21.0951107480', 'preço guardado com 10 casas');
SELECT is((SELECT valor_contratado FROM public.contrato_item WHERE id = 'c0000000-0000-4000-8000-000000000041'),
  200263.75::numeric, 'valor da linha calculado pelo banco: round(9493,373 × 21,0951107480) = 200.263,75 (igual ao pacote)');
SELECT is(round(0.005::numeric, 2), 0.01::numeric, 'round do banco: meio para longe do zero (+)');
SELECT is(round(-0.005::numeric, 2), -0.01::numeric, 'round do banco: meio para longe do zero (−)');
SELECT throws_ok(
  $$ UPDATE public.contrato_item SET valor_contratado = 1 WHERE id = 'c0000000-0000-4000-8000-000000000041' $$,
  '428C9', NULL, 'valor calculado não aceita valor digitado');

-- ── Integridade entre empresas (vale para qualquer papel) ─────────────────────
SET LOCAL ROLE service_role;
SELECT throws_ok(
  $$ INSERT INTO public.contrato (empresa_id, obra_id, cliente_id, numero, criado_por, atualizado_por)
     VALUES ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000012', 'X',
             'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011') $$,
  '23503', NULL, 'contrato da Alfa não aponta para cliente da Beta (nem pela service_role)');
SELECT throws_ok(
  $$ INSERT INTO public.contrato (empresa_id, obra_id, cliente_id, numero, criado_por, atualizado_por)
     VALUES ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000011', 'Y',
             'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011') $$,
  '23503', NULL, 'contrato da Alfa não aponta para obra da Beta');
SELECT throws_ok(
  $$ INSERT INTO public.contrato_item (empresa_id, contrato_id, obra_id, descricao, unidade, quantidade_contratada, preco_unitario, criado_por, atualizado_por)
     VALUES ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000022', 'b0000000-0000-4000-8000-000000000021', 'Invasão', 'M2', 1, 1,
             'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011') $$,
  '23503', NULL, 'item com empresa Alfa não entra em contrato da Beta');
SELECT throws_ok(
  $$ INSERT INTO public.contrato_item (empresa_id, contrato_id, obra_id, local_id, descricao, unidade, quantidade_contratada, preco_unitario, criado_por, atualizado_por)
     VALUES ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000032',
             'Bloco de outra obra', 'M2', 1, 1, 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011') $$,
  '23503', NULL, 'item não usa bloco de outra obra (mesmo da mesma empresa)');
SELECT throws_ok(
  $$ INSERT INTO public.contrato_item (empresa_id, contrato_id, obra_id, descricao, unidade, quantidade_contratada, preco_unitario, criado_por, atualizado_por)
     VALUES ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000022',
             'Obra trocada', 'M2', 1, 1, 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011') $$,
  '23503', NULL, 'item precisa estar na obra do contrato');
SELECT throws_ok(
  $$ INSERT INTO public.boletim_item (empresa_id, boletim_id, contrato_id, contrato_item_id, qtd_periodo, preco_unitario, criado_por, atualizado_por)
     VALUES ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000051', 'c0000000-0000-4000-8000-000000000022',
             'c0000000-0000-4000-8000-000000000042', 1, 0, 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011') $$,
  '23503', NULL, 'boletim só mede item do próprio contrato');
SELECT throws_ok(
  $$ INSERT INTO public.local (empresa_id, obra_id, pai_id, tipo, nome, criado_por, atualizado_por)
     VALUES ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000022', 'c0000000-0000-4000-8000-000000000031', 'pavimento', '1º',
             'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011') $$,
  '23503', NULL, 'local filho precisa estar na mesma obra do pai');
SELECT throws_ok(
  $$ INSERT INTO public.contrato_item (empresa_id, contrato_id, obra_id, local_id, codigo_origem, descricao, unidade, quantidade_contratada, preco_unitario, criado_por, atualizado_por)
     VALUES ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000031',
             '1', 'Duplicado', 'M2', 1, 1, 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011') $$,
  '23505', NULL, 'código de item não se repete no mesmo bloco do contrato (duplicidade)');
SELECT throws_ok(
  $$ UPDATE public.contrato SET empresa_id = 'b0000000-0000-4000-8000-000000000001' WHERE id = 'c0000000-0000-4000-8000-000000000021' $$,
  NULL, NULL, 'contrato não muda de empresa');

-- ── Boletim: preço copiado, limite do contratado, aprovação ───────────────────
SELECT lives_ok(
  $$ INSERT INTO public.boletim_item (id, empresa_id, boletim_id, contrato_id, contrato_item_id, qtd_periodo, preco_unitario, criado_por, atualizado_por)
     VALUES ('c0000000-0000-4000-8000-000000000071', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000051', 'c0000000-0000-4000-8000-000000000021',
             'c0000000-0000-4000-8000-000000000041', 3480.903433, 999999, 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011') $$,
  'item de boletim em rascunho é aceito');
SELECT is((SELECT preco_unitario::text || ' | ' || valor_periodo::text FROM public.boletim_item WHERE id = 'c0000000-0000-4000-8000-000000000071'),
  '21.0951107480 | 73430.04', 'preço do boletim vem do contrato (o enviado é ignorado) e o valor do período é calculado');
SELECT throws_ok(
  $$ UPDATE public.boletim_item SET qtd_acumulada_anterior = 6012.469568 WHERE id = 'c0000000-0000-4000-8000-000000000071' $$,
  'P0001', NULL, 'acumulado não passa da quantidade contratada');
SELECT throws_ok(
  $$ UPDATE public.boletim_medicao SET status = 'aprovado', aprovado_por = 'a0000000-0000-4000-8000-000000000011', aprovado_em = now()
     WHERE id = 'c0000000-0000-4000-8000-000000000052' $$,
  'P0001', NULL, 'boletim sem itens não é aprovado');
SELECT throws_ok(
  $$ UPDATE public.boletim_medicao SET status = 'aprovado' WHERE id = 'c0000000-0000-4000-8000-000000000051' $$,
  '23514', NULL, 'aprovação exige aprovador e data');
SELECT lives_ok(
  $$ UPDATE public.boletim_medicao SET status = 'aprovado', aprovado_por = 'a0000000-0000-4000-8000-000000000011', aprovado_em = now(),
       atualizado_por = 'a0000000-0000-4000-8000-000000000011'
     WHERE id = 'c0000000-0000-4000-8000-000000000051' $$,
  'boletim com itens é aprovado');

-- ── Imutabilidade depois da aprovação ─────────────────────────────────────────
SELECT throws_ok(
  $$ UPDATE public.boletim_medicao SET numero = 9 WHERE id = 'c0000000-0000-4000-8000-000000000051' $$,
  'P0001', NULL, 'boletim aprovado não muda');
SELECT throws_ok(
  $$ UPDATE public.boletim_medicao SET status = 'rascunho', aprovado_por = NULL, aprovado_em = NULL WHERE id = 'c0000000-0000-4000-8000-000000000051' $$,
  'P0001', NULL, 'boletim aprovado não volta para rascunho');
SELECT throws_ok(
  $$ UPDATE public.boletim_item SET qtd_periodo = 1 WHERE id = 'c0000000-0000-4000-8000-000000000071' $$,
  'P0001', NULL, 'item de boletim aprovado não muda');
SELECT throws_ok(
  $$ UPDATE public.contrato_item SET preco_unitario = 25 WHERE id = 'c0000000-0000-4000-8000-000000000041' $$,
  'P0001', NULL, 'preço de item com medição aprovada não muda');
SELECT throws_ok(
  $$ UPDATE public.contrato_item SET quantidade_contratada = 1 WHERE id = 'c0000000-0000-4000-8000-000000000041' $$,
  'P0001', NULL, 'quantidade de item com medição aprovada não muda');
SELECT lives_ok(
  $$ UPDATE public.contrato_item SET descricao = 'Drywall estrutura (revisado)' WHERE id = 'c0000000-0000-4000-8000-000000000041' $$,
  'descrição do item continua editável');
SELECT throws_ok(
  $$ DELETE FROM public.boletim_medicao WHERE id = 'c0000000-0000-4000-8000-000000000051' $$,
  'P0001', NULL, 'boletim nunca é apagado');
SELECT throws_ok($$ DELETE FROM public.contrato WHERE id = 'c0000000-0000-4000-8000-000000000021' $$, 'P0001', NULL, 'contrato nunca é apagado');
SELECT throws_ok($$ DELETE FROM public.boletim_item $$, 'P0001', NULL, 'item de boletim nunca é apagado');
SELECT throws_ok($$ TRUNCATE public.boletim_item $$, 'P0001', NULL, 'TRUNCATE bloqueado');
SELECT throws_ok(
  $$ UPDATE public.boletim_medicao SET status = 'cancelado', cancelado_por = 'a0000000-0000-4000-8000-000000000011', cancelado_em = now()
     WHERE id = 'c0000000-0000-4000-8000-000000000051' $$,
  '23514', NULL, 'cancelamento exige motivo');
SELECT lives_ok(
  $$ UPDATE public.boletim_medicao SET status = 'cancelado', cancelado_por = 'a0000000-0000-4000-8000-000000000011', cancelado_em = now(),
       motivo_cancelamento = 'Cliente pediu reemissão', atualizado_por = 'a0000000-0000-4000-8000-000000000011'
     WHERE id = 'c0000000-0000-4000-8000-000000000051' $$,
  'boletim aprovado pode ser cancelado com motivo');
SELECT throws_ok(
  $$ UPDATE public.boletim_medicao SET observacao = 'x' WHERE id = 'c0000000-0000-4000-8000-000000000051' $$,
  'P0001', NULL, 'boletim cancelado é final');

-- ── Nota fiscal, arquivo e importação ─────────────────────────────────────────
SELECT throws_ok(
  $$ UPDATE public.documento_fiscal SET valor_servico = 1 WHERE id = 'c0000000-0000-4000-8000-000000000061' $$,
  'P0001', NULL, 'valor da NF não muda depois de registrado');
SELECT lives_ok(
  $$ UPDATE public.documento_fiscal SET contrato_id = 'c0000000-0000-4000-8000-000000000021' WHERE id = 'c0000000-0000-4000-8000-000000000061' $$,
  'vínculo manual da NF ao contrato é permitido');
SELECT throws_ok(
  $$ INSERT INTO public.documento_fiscal (empresa_id, chave_acesso, numero, data_emissao, prestador_documento, valor_servico, criado_por, atualizado_por)
     VALUES ('a0000000-0000-4000-8000-000000000001', repeat('1', 50), '12', '2026-12-01', '11111111000111', 1, 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011') $$,
  '23505', NULL, 'a mesma NF não entra duas vezes');
SELECT throws_ok(
  $$ UPDATE public.arquivo SET nome_original = 'outro.xlsx' $$,
  'P0001', NULL, 'arquivo de origem é imutável');
SELECT throws_ok(
  $$ UPDATE public.importacao SET analise = '{}' WHERE id = 'c0000000-0000-4000-8000-000000000a02' $$,
  'P0001', NULL, 'a análise original da importação não muda');
SELECT throws_ok(
  $$ UPDATE public.importacao SET status = 'descartada', decidido_por = 'a0000000-0000-4000-8000-000000000011', decidido_em = now()
     WHERE id = 'c0000000-0000-4000-8000-000000000a02' $$,
  '23514', NULL, 'descartar exige motivo');

-- ── Histórico ─────────────────────────────────────────────────────────────────
SELECT is(
  (SELECT string_agg(operacao || ':' || coalesce(depois->>'status', ''), ',' ORDER BY id) FROM public.auditoria_contratual
   WHERE registro_id = 'c0000000-0000-4000-8000-000000000051'),
  'INSERT:rascunho,UPDATE:aprovado,UPDATE:cancelado', 'histórico registra criação, aprovação e cancelamento do boletim');
SELECT is(
  (SELECT count(*)::int FROM public.auditoria_contratual WHERE usuario_id IS NULL),
  0, 'todo registro do histórico tem o usuário responsável');
SELECT is(
  (SELECT count(*)::int FROM public.auditoria_contratual WHERE tabela = 'importacao' AND depois ? 'analise'),
  0, 'histórico não duplica a análise do documento');
SELECT throws_ok($$ UPDATE public.auditoria_contratual SET usuario_id = NULL $$, 'P0001', NULL, 'histórico não é alterado');
SELECT throws_ok($$ DELETE FROM public.auditoria_contratual $$, 'P0001', NULL, 'histórico não é apagado');
RESET ROLE;

-- ── RLS: acesso direto com a anon key + JWT ───────────────────────────────────
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub": "b0000000-0000-4000-8000-000000000011", "role": "authenticated"}';
SELECT is(
  (SELECT count(*)::int FROM public.contrato) + (SELECT count(*)::int FROM public.contrato_item WHERE empresa_id = 'a0000000-0000-4000-8000-000000000001')
  + (SELECT count(*)::int FROM public.auditoria_contratual WHERE empresa_id = 'a0000000-0000-4000-8000-000000000001'),
  1, 'gestor da Beta vê só o próprio contrato e nada da Alfa (contrato, itens, histórico)');
SELECT throws_ok(
  $$ INSERT INTO public.cliente (empresa_id, razao_social, criado_por, atualizado_por)
     VALUES ('b0000000-0000-4000-8000-000000000001', 'Direto no banco', 'b0000000-0000-4000-8000-000000000011', 'b0000000-0000-4000-8000-000000000011') $$,
  '42501', NULL, 'escrita direta no banco é negada (só pela API)');

SET LOCAL request.jwt.claims = '{"sub": "a0000000-0000-4000-8000-000000000014", "role": "authenticated"}';
SELECT is((SELECT count(*)::int FROM public.contrato_item), 1, 'financeiro da Alfa lê os itens da Alfa (controle positivo)');
SELECT throws_ok($$ SELECT analise FROM public.importacao $$, '42501', NULL, 'conteúdo da análise é invisível no acesso direto');

SET LOCAL request.jwt.claims = '{"sub": "a0000000-0000-4000-8000-000000000012", "role": "authenticated"}';
SELECT is(
  (SELECT count(*)::int FROM public.contrato) + (SELECT count(*)::int FROM public.contrato_item) + (SELECT count(*)::int FROM public.boletim_item),
  0, 'engenheiro não lê contratos nem preços (decisão D3 pendente)');
SET LOCAL request.jwt.claims = '{"sub": "a0000000-0000-4000-8000-000000000015", "role": "authenticated"}';
SELECT is((SELECT count(*)::int FROM public.documento_fiscal), 0, 'compras não lê notas fiscais');
RESET ROLE;

SET LOCAL ROLE anon;
SELECT throws_ok($$ SELECT * FROM public.contrato $$, '42501', NULL, 'anon não acessa contratos');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

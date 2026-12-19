-- Sprint 2 — RLS e privilégios para quem acessa o banco DIRETO (PostgREST com
-- a anon key pública + JWT do próprio usuário). A API não depende disso; é a
-- segunda linha de defesa. Usa o seed de teste; tudo em ROLLBACK.
BEGIN;
SELECT plan(14);

-- Gestor da BETA autenticado direto no banco
SET LOCAL role authenticated;
SET LOCAL request.jwt.claims = '{"sub": "b0000000-0000-4000-8000-000000000011", "role": "authenticated"}';

SELECT throws_ok(
  $$ INSERT INTO public.obra_usuario (obra_id, usuario_id)
     VALUES ('a0000000-0000-4000-8000-000000000021', 'b0000000-0000-4000-8000-000000000011') $$,
  '42501', NULL, 'Gestor da Beta NÃO se vincula a obra da Alfa (antes conseguia)');

SELECT throws_ok(
  $$ INSERT INTO public.obra_usuario (obra_id, usuario_id)
     VALUES ('b0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000012') $$,
  '42501', NULL, 'Gestor da Beta NÃO vincula usuário da Alfa à própria obra');

SELECT is(
  (SELECT count(*)::int FROM public.medicao WHERE id = 'a0000000-0000-4000-8000-000000000051'),
  0, 'Gestor da Beta não lê medição da Alfa');

SELECT throws_ok(
  $$ INSERT INTO public.medicao_historico (medicao_id, alterado_por, campo_alterado, valor_anterior, valor_novo, motivo)
     VALUES ('a0000000-0000-4000-8000-000000000051', 'b0000000-0000-4000-8000-000000000011', 'quantidade', '10', '1', 'adulteração vinda de outra empresa') $$,
  '42501', NULL, 'Gestor da Beta NÃO grava histórico em medição da Alfa (antes conseguia)');

SELECT throws_ok(
  $$ SELECT codigo_acesso_hash FROM public.usuario $$,
  '42501', NULL, 'Hash do código de acesso é invisível (coluna sem privilégio)');

SELECT throws_ok(
  $$ SELECT codigo_acesso_hash FROM public.funcionario $$,
  '42501', NULL, 'Hash do código do funcionário é invisível');

SELECT throws_ok(
  $$ UPDATE public.usuario SET perfil = 'GESTOR' WHERE id = 'b0000000-0000-4000-8000-000000000012' $$,
  '42501', NULL, 'Ninguém altera perfil direto no banco (escalada de privilégio)');

SELECT throws_ok(
  $$ UPDATE public.usuario SET empresa_id = 'a0000000-0000-4000-8000-000000000001' WHERE id = 'b0000000-0000-4000-8000-000000000011' $$,
  '42501', NULL, 'Ninguém troca a própria empresa direto no banco');

SELECT throws_ok($$ SELECT * FROM public.convite $$, '42501', NULL, 'convite inacessível');
SELECT throws_ok($$ SELECT * FROM public.recuperacao_senha $$, '42501', NULL, 'recuperacao_senha inacessível');
SELECT throws_ok($$ SELECT * FROM public.sessao $$, '42501', NULL, 'sessao inacessível');
-- Função revogada: conferida por privilégio. Chamar uma função sem EXECUTE após
-- `SET ROLE` derruba o backend na imagem local do Supabase (supautils/pgaudit);
-- pelo PostgREST a resposta é 42501 normal (coberto nos testes de integração).
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.bm_verificar_senha(text, text)', 'EXECUTE'),
  'authenticated não executa a conferência de senha (só a API)');

-- Controle positivo: o gestor da Beta ainda vê os próprios colegas
SELECT is(
  (SELECT count(*)::int FROM public.usuario WHERE empresa_id = 'b0000000-0000-4000-8000-000000000001'),
  2, 'Gestor da Beta lê os colegas da própria empresa (colunas permitidas)');

RESET role;
SELECT ok(
  NOT has_function_privilege('anon', 'public.bm_verificar_senha(text, text)', 'EXECUTE'),
  'anon não executa a conferência de senha');

SELECT * FROM finish();
ROLLBACK;

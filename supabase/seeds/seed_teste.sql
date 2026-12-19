-- ============================================================================
-- Brain Master — seed de TESTES (Supabase local e staging)
--
-- SOMENTE DADOS FICTÍCIOS. Nunca rodar em produção.
-- Determinístico: IDs fixos, usados pelos testes de integração da API
-- (codigo/apps/api/test/integracao) e pelos testes pgTAP (supabase/tests).
--
-- Senha de todos os usuários por e-mail: Senha-Teste-Local-123 (bcrypt custo 10, igual ao GoTrue)
-- Códigos de acesso (HMAC com o segredo de TESTE abaixo; a API local usa o
-- mesmo valor em CODIGO_ACESSO_SEGREDO — ver codigo/apps/api/.env.test):
--   ENG-TSTA2222  engenheiro Alfa 1 (vinculado só à Obra Alfa Norte)
--   ENG-TSTA3333  engenheiro Alfa 2 (vinculado só à Obra Alfa Sul)
--   ENG-TSTB2222  engenheiro Beta   (vinculado à Obra Beta Centro)
--   FUN-TSTA2222  funcionário Alfa 1 (Obra Alfa Norte)
--   FUN-TSTA3333  funcionário Alfa 2 (Obra Alfa Norte)
--   FUN-TSTA4444  funcionário Alfa 3 (Obra Alfa Sul)
--   FUN-TSTB2222  funcionário Beta 1 (Obra Beta Centro)
--
-- Mapa de IDs (a = empresa Alfa, b = empresa Beta):
--   ...0001 empresa · ...0011 gestor · ...0012/13 engenheiros · ...0014 financeiro
--   ...0015 compras · ...0021/22 obras · ...0031..33 funcionários · ...0041/42 serviços
--   ...0051..54 medições · ...0061/62 pagamentos
-- ============================================================================

DO $seed$
DECLARE
  -- Segredo SOMENTE de teste. A API recusa este valor fora de NODE_ENV=test.
  v_segredo CONSTANT TEXT := 'teste-local-codigo-acesso-NAO-USAR-EM-PRODUCAO-9f3c';
  v_senha   CONSTANT TEXT := 'Senha-Teste-Local-123';
  u RECORD;
BEGIN
  -- ── Usuários do Auth (e-mail + senha) ───────────────────────────────────────
  FOR u IN
    SELECT * FROM (VALUES
      ('a0000000-0000-4000-8000-000000000011'::uuid, 'gestor.alfa@teste.local'),
      ('a0000000-0000-4000-8000-000000000012'::uuid, 'eng1.alfa@teste.local'),
      ('a0000000-0000-4000-8000-000000000013'::uuid, 'eng2.alfa@teste.local'),
      ('a0000000-0000-4000-8000-000000000014'::uuid, 'financeiro.alfa@teste.local'),
      ('a0000000-0000-4000-8000-000000000015'::uuid, 'compras.alfa@teste.local'),
      ('b0000000-0000-4000-8000-000000000011'::uuid, 'gestor.beta@teste.local'),
      ('b0000000-0000-4000-8000-000000000012'::uuid, 'eng.beta@teste.local')
    ) AS t(id, email)
  LOOP
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt(v_senha, extensions.gen_salt('bf', 10)), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
    );
    INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    VALUES (
      gen_random_uuid(), u.id, u.id::text,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      'email', now(), now(), now()
    );
  END LOOP;

  -- ── Empresas ────────────────────────────────────────────────────────────────
  INSERT INTO public.empresa (id, nome, plano, status) VALUES
    ('a0000000-0000-4000-8000-000000000001', 'Construtora Alfa (TESTE)', 'trial', 'ativo'),
    ('b0000000-0000-4000-8000-000000000001', 'Construtora Beta (TESTE)', 'trial', 'ativo');

  -- ── Usuários da plataforma ──────────────────────────────────────────────────
  INSERT INTO public.usuario (id, empresa_id, nome, perfil, codigo_acesso_hash, codigo_acesso_gerado_em) VALUES
    ('a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000001', 'Gestora Alfa',     'GESTOR',     NULL, NULL),
    ('a0000000-0000-4000-8000-000000000012', 'a0000000-0000-4000-8000-000000000001', 'Engenheiro Alfa 1', 'ENGENHEIRO',
      encode(extensions.hmac('ENG-TSTA2222', v_segredo, 'sha256'), 'hex'), now()),
    ('a0000000-0000-4000-8000-000000000013', 'a0000000-0000-4000-8000-000000000001', 'Engenheira Alfa 2', 'ENGENHEIRO',
      encode(extensions.hmac('ENG-TSTA3333', v_segredo, 'sha256'), 'hex'), now()),
    ('a0000000-0000-4000-8000-000000000014', 'a0000000-0000-4000-8000-000000000001', 'Financeiro Alfa',   'FINANCEIRO', NULL, NULL),
    ('a0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000001', 'Compras Alfa',      'COMPRAS',    NULL, NULL),
    ('b0000000-0000-4000-8000-000000000011', 'b0000000-0000-4000-8000-000000000001', 'Gestor Beta',       'GESTOR',     NULL, NULL),
    ('b0000000-0000-4000-8000-000000000012', 'b0000000-0000-4000-8000-000000000001', 'Engenheiro Beta',   'ENGENHEIRO',
      encode(extensions.hmac('ENG-TSTB2222', v_segredo, 'sha256'), 'hex'), now());

  -- e-mail espelhado do Auth (Sprint 2) e gestor responsável de cada empresa
  UPDATE public.usuario AS usr SET email = lower(au.email)
  FROM auth.users AS au WHERE au.id = usr.id;
  UPDATE public.empresa SET gestor_responsavel_id = 'a0000000-0000-4000-8000-000000000011' WHERE id = 'a0000000-0000-4000-8000-000000000001';
  UPDATE public.empresa SET gestor_responsavel_id = 'b0000000-0000-4000-8000-000000000011' WHERE id = 'b0000000-0000-4000-8000-000000000001';

  -- ── Obras e vínculos ────────────────────────────────────────────────────────
  INSERT INTO public.obra (id, empresa_id, nome, cliente, status) VALUES
    ('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000001', 'Obra Alfa Norte (TESTE)',  'Cliente Fictício 1', 'ativa'),
    ('a0000000-0000-4000-8000-000000000022', 'a0000000-0000-4000-8000-000000000001', 'Obra Alfa Sul (TESTE)',    'Cliente Fictício 2', 'ativa'),
    ('b0000000-0000-4000-8000-000000000021', 'b0000000-0000-4000-8000-000000000001', 'Obra Beta Centro (TESTE)', 'Cliente Fictício 3', 'ativa');

  INSERT INTO public.obra_usuario (obra_id, usuario_id) VALUES
    ('a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000012'),
    ('a0000000-0000-4000-8000-000000000022', 'a0000000-0000-4000-8000-000000000013'),
    ('b0000000-0000-4000-8000-000000000021', 'b0000000-0000-4000-8000-000000000012');

  -- ── Funcionários ────────────────────────────────────────────────────────────
  INSERT INTO public.funcionario (created_at, id, empresa_id, obra_id, nome, funcao, tipo_pagamento, ativo, codigo_acesso_hash, codigo_acesso_gerado_em) VALUES
    (DATE '2026-10-01', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000021',
      'Funcionário Alfa 1', 'Pedreiro',  'POR_PRODUCAO', TRUE, encode(extensions.hmac('FUN-TSTA2222', v_segredo, 'sha256'), 'hex'), now()),
    (DATE '2026-10-01', 'a0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000021',
      'Funcionária Alfa 2', 'Pintora',   'POR_PRODUCAO', TRUE, encode(extensions.hmac('FUN-TSTA3333', v_segredo, 'sha256'), 'hex'), now()),
    (DATE '2026-10-01', 'a0000000-0000-4000-8000-000000000033', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000022',
      'Funcionário Alfa 3', 'Servente',  'POR_PRODUCAO', TRUE, encode(extensions.hmac('FUN-TSTA4444', v_segredo, 'sha256'), 'hex'), now()),
    (DATE '2026-10-01', 'b0000000-0000-4000-8000-000000000031', 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000021',
      'Funcionário Beta 1', 'Pedreiro',  'POR_PRODUCAO', TRUE, encode(extensions.hmac('FUN-TSTB2222', v_segredo, 'sha256'), 'hex'), now());

  -- ── Serviços ────────────────────────────────────────────────────────────────
  INSERT INTO public.servico (id, obra_id, nome, unidade_medida, valor_pagamento, valor_cobranca) VALUES
    ('a0000000-0000-4000-8000-000000000041', 'a0000000-0000-4000-8000-000000000021', 'Alvenaria (TESTE)', 'M2', 28.00, 45.00),
    ('a0000000-0000-4000-8000-000000000042', 'a0000000-0000-4000-8000-000000000022', 'Reboco (TESTE)',    'M2', 14.00, 25.00),
    ('b0000000-0000-4000-8000-000000000041', 'b0000000-0000-4000-8000-000000000021', 'Pintura (TESTE)',   'M2', 12.00, 20.00);

  -- ── Medições ────────────────────────────────────────────────────────────────
  INSERT INTO public.medicao (id, obra_id, funcionario_id, servico_id, data, quantidade, valor_calculado, valor_cobranca_calculado, medido_por, aprovado_por, status) VALUES
    -- Alfa Norte: duas ativas (funcionários 1 e 2) e uma pendente de aprovação
    ('a0000000-0000-4000-8000-000000000051', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041',
      DATE '2026-11-02', 10, 280.00, 450.00, 'a0000000-0000-4000-8000-000000000011', NULL, 'ativa'),
    ('a0000000-0000-4000-8000-000000000052', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000041',
      DATE '2026-11-03', 5, 140.00, 225.00, 'a0000000-0000-4000-8000-000000000011', NULL, 'ativa'),
    ('a0000000-0000-4000-8000-000000000053', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000041',
      DATE '2026-11-04', 8, 224.00, 360.00, 'a0000000-0000-4000-8000-000000000012', NULL, 'pendente_aprovacao'),
    -- Alfa Sul: pendente de aprovação registrada pelo engenheiro 2
    ('a0000000-0000-4000-8000-000000000054', 'a0000000-0000-4000-8000-000000000022', 'a0000000-0000-4000-8000-000000000033', 'a0000000-0000-4000-8000-000000000042',
      DATE '2026-11-04', 20, 280.00, 500.00, 'a0000000-0000-4000-8000-000000000013', NULL, 'pendente_aprovacao'),
    -- Beta: uma ativa e uma pendente (para provar o isolamento da fila de aprovação)
    ('b0000000-0000-4000-8000-000000000051', 'b0000000-0000-4000-8000-000000000021', 'b0000000-0000-4000-8000-000000000031', 'b0000000-0000-4000-8000-000000000041',
      DATE '2026-11-02', 30, 360.00, 600.00, 'b0000000-0000-4000-8000-000000000011', NULL, 'ativa'),
    ('b0000000-0000-4000-8000-000000000052', 'b0000000-0000-4000-8000-000000000021', 'b0000000-0000-4000-8000-000000000031', 'b0000000-0000-4000-8000-000000000041',
      DATE '2026-11-05', 12, 144.00, 240.00, 'b0000000-0000-4000-8000-000000000012', NULL, 'pendente_aprovacao');

  INSERT INTO public.medicao_historico (medicao_id, alterado_por, campo_alterado, valor_anterior, valor_novo, motivo) VALUES
    ('a0000000-0000-4000-8000-000000000051', 'a0000000-0000-4000-8000-000000000011', 'status', '', 'ativa', 'Registrada pelo gestor (seed de teste).');

  -- ── Pagamentos ──────────────────────────────────────────────────────────────
  INSERT INTO public.pagamento (id, obra_id, funcionario_id, periodo_inicio, periodo_fim, valor_total, data_pagamento, pago_por, status) VALUES
    ('a0000000-0000-4000-8000-000000000061', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000031',
      DATE '2026-10-16', DATE '2026-10-31', 500.00, DATE '2026-11-01', 'a0000000-0000-4000-8000-000000000011', 'realizado'),
    ('a0000000-0000-4000-8000-000000000062', 'a0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000032',
      DATE '2026-10-16', DATE '2026-10-31', 300.00, NULL, NULL, 'pendente'),
    ('b0000000-0000-4000-8000-000000000061', 'b0000000-0000-4000-8000-000000000021', 'b0000000-0000-4000-8000-000000000031',
      DATE '2026-10-16', DATE '2026-10-31', 700.00, DATE '2026-11-01', 'b0000000-0000-4000-8000-000000000011', 'realizado');
END
$seed$;

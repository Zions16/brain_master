-- Sprint 2 — autenticação real, usuários, empresas, convites (ADR-010)
--
-- A API emite todos os tokens. Para e-mail e senha, a senha é conferida aqui
-- (bm_verificar_senha), sem criar sessão no GoTrue: o login de todos os usuários
-- sai do IP do servidor e o limite de sign-in do GoTrue (por IP) travaria a API.

-- ── 1. usuario: e-mail e estado da conta ──────────────────────────────────────
ALTER TABLE public.usuario
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now();

-- e-mail espelhado do auth.users (só para listagens; a fonte é o Auth)
UPDATE public.usuario u
SET email = lower(a.email)
FROM auth.users a
WHERE a.id = u.id AND u.email IS NULL AND a.email NOT LIKE '%@eng.brainmaster.internal';

CREATE UNIQUE INDEX IF NOT EXISTS idx_usuario_email ON public.usuario (lower(email)) WHERE email IS NOT NULL;

-- ── 2. empresa: estado e gestor responsável ───────────────────────────────────
ALTER TABLE public.empresa
  ADD COLUMN IF NOT EXISTS gestor_responsavel_id UUID REFERENCES public.usuario(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now();

UPDATE public.empresa SET status = 'ativo' WHERE status IS NULL OR status NOT IN ('ativo', 'suspenso', 'cancelado');
ALTER TABLE public.empresa DROP CONSTRAINT IF EXISTS empresa_status_check;
ALTER TABLE public.empresa ADD CONSTRAINT empresa_status_check CHECK (status IN ('ativo', 'suspenso', 'cancelado'));

UPDATE public.empresa e
SET gestor_responsavel_id = (
  SELECT u.id FROM public.usuario u
  WHERE u.empresa_id = e.id AND u.perfil = 'GESTOR'
  ORDER BY u.created_at ASC LIMIT 1
)
WHERE e.gestor_responsavel_id IS NULL;

-- ── 3. convites (perfis com e-mail: GESTOR, FINANCEIRO, COMPRAS) ──────────────
-- ENGENHEIRO e FUNCIONARIO entram por código FUN/ENG (ADR-008), não por convite.
CREATE TABLE IF NOT EXISTS public.convite (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id  UUID NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  email       TEXT NOT NULL CHECK (email = lower(email) AND position('@' in email) > 1),
  nome        TEXT,
  perfil      TEXT NOT NULL CHECK (perfil IN ('GESTOR', 'FINANCEIRO', 'COMPRAS')),
  token_hash  TEXT NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  criado_por  UUID NOT NULL REFERENCES public.usuario(id),
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_em   TIMESTAMPTZ NOT NULL,
  aceito_em   TIMESTAMPTZ,
  usuario_id  UUID REFERENCES public.usuario(id),
  revogado_em TIMESTAMPTZ,
  CONSTRAINT convite_um_desfecho CHECK (aceito_em IS NULL OR revogado_em IS NULL)
);
-- só um convite pendente por e-mail em cada empresa
CREATE UNIQUE INDEX IF NOT EXISTS idx_convite_pendente
  ON public.convite (empresa_id, email) WHERE aceito_em IS NULL AND revogado_em IS NULL;

-- ── 4. recuperação de senha ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.recuperacao_senha (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES public.usuario(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_em  TIMESTAMPTZ NOT NULL,
  usado_em   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_recuperacao_usuario ON public.recuperacao_senha (usuario_id) WHERE usado_em IS NULL;

-- Só a API (service_role) usa estas tabelas.
ALTER TABLE public.convite           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recuperacao_senha ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.convite           FROM anon, authenticated;
REVOKE ALL ON public.recuperacao_senha FROM anon, authenticated;

-- ── 5. conferência de senha sem sessão no GoTrue ──────────────────────────────
-- Devolve o id quando e-mail e senha conferem (conta confirmada, não banida,
-- não apagada); senão NULL. Para e-mail inexistente, ainda calcula um bcrypt
-- (hash fictício) para o tempo de resposta não revelar se o e-mail existe.
CREATE OR REPLACE FUNCTION public.bm_verificar_senha(p_email TEXT, p_senha TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id   UUID;
  v_hash TEXT;
BEGIN
  SELECT u.id, u.encrypted_password INTO v_id, v_hash
  FROM auth.users u
  WHERE lower(u.email) = lower(trim(p_email))
    AND u.deleted_at IS NULL
    AND u.email_confirmed_at IS NOT NULL
    AND (u.banned_until IS NULL OR u.banned_until < now())
  LIMIT 1;

  IF v_id IS NULL OR v_hash IS NULL OR v_hash = '' THEN
    PERFORM extensions.crypt(p_senha, '$2a$10$XbvO1Gu6TMjNqrhfu1UtIuewTbPfNUp7iWzckZFV/TrUDFAwC0bVK');
    RETURN NULL;
  END IF;

  IF v_hash = extensions.crypt(p_senha, v_hash) THEN
    RETURN v_id;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.bm_verificar_senha(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bm_verificar_senha(TEXT, TEXT) TO service_role;

-- ── 6. Correções de RLS (achadas na auditoria da Sprint 2) ────────────────────
-- 6a. obra_usuario: o gestor só vincula/desvincula obra E usuário da PRÓPRIA
--     empresa. Antes, um gestor da empresa B podia se vincular a uma obra da
--     empresa A e passar a ler as medições dela (obra_vinculada).
--     As checagens usam funções SECURITY DEFINER: uma subconsulta em `obra`
--     dentro da policy de `obra_usuario` reentraria na policy de `obra` (que lê
--     obra_usuario) e causaria recursão infinita.
CREATE OR REPLACE FUNCTION public.bm_obra_da_minha_empresa(p_obra_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM obra WHERE id = p_obra_id AND empresa_id = get_minha_empresa())
$$;

CREATE OR REPLACE FUNCTION public.bm_usuario_da_minha_empresa(p_usuario_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM usuario WHERE id = p_usuario_id AND empresa_id = get_minha_empresa())
$$;

REVOKE EXECUTE ON FUNCTION public.bm_obra_da_minha_empresa(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.bm_usuario_da_minha_empresa(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bm_obra_da_minha_empresa(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bm_usuario_da_minha_empresa(UUID) TO authenticated;

DROP POLICY IF EXISTS "obra_usuario: gestor vincula" ON public.obra_usuario;
CREATE POLICY "obra_usuario: gestor vincula" ON public.obra_usuario
  FOR INSERT WITH CHECK (
    get_meu_perfil() = 'GESTOR'
    AND bm_obra_da_minha_empresa(obra_id)
    AND bm_usuario_da_minha_empresa(usuario_id)
  );

DROP POLICY IF EXISTS "obra_usuario: gestor desvincula" ON public.obra_usuario;
CREATE POLICY "obra_usuario: gestor desvincula" ON public.obra_usuario
  FOR DELETE USING (
    get_meu_perfil() = 'GESTOR'
    AND bm_obra_da_minha_empresa(obra_id)
  );

-- 6b. medicao_historico: só registra histórico de medição de obra vinculada.
--     Antes, qualquer engenheiro/gestor inseria histórico (imutável!) em medição
--     de outra empresa.
DROP POLICY IF EXISTS "medicao_historico: insert auditavel" ON public.medicao_historico;
CREATE POLICY "medicao_historico: insert auditavel" ON public.medicao_historico
  FOR INSERT WITH CHECK (
    get_meu_perfil() IN ('ENGENHEIRO', 'GESTOR')
    AND medicao_id IN (SELECT m.id FROM public.medicao m WHERE obra_vinculada(m.obra_id))
    AND alterado_por = auth.uid()
  );

-- 6c. Colunas sensíveis invisíveis para anon/authenticated (hash do código).
REVOKE SELECT ON public.usuario FROM anon, authenticated;
GRANT SELECT (id, empresa_id, nome, perfil, email, ativo, created_at) ON public.usuario TO authenticated;
REVOKE SELECT ON public.funcionario FROM anon, authenticated;
GRANT SELECT (id, empresa_id, obra_id, nome, funcao, tipo_pagamento, valor_base, ativo, created_at) ON public.funcionario TO authenticated;

-- 6d. Ninguém altera o próprio perfil/empresa por fora da API.
REVOKE INSERT, UPDATE, DELETE ON public.usuario FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.empresa FROM anon, authenticated;
REVOKE ALL ON public.sessao, public.tentativa_acesso FROM anon, authenticated;

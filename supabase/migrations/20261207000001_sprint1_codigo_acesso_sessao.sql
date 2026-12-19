-- Sprint 1 · S6 — Códigos de acesso FUN/ENG com hash + sessões revogáveis
--
-- Antes: `token_acesso` em texto puro (FUN-XXXXX / ENG-XXXXX, 5 caracteres,
-- Math.random), único fator de login, JWT de 7 dias sem revogação.
--
-- Agora:
--  * `codigo_acesso_hash` = HMAC-SHA256(CODIGO_ACESSO_SEGREDO, código).
--    O segredo fica só na API; vazar o banco não permite testar códigos offline.
--  * O código em texto aparece uma única vez (criação/regeneração).
--  * `sessao`: cada login por código cria uma sessão revogável; o JWT leva o
--    `sid` e a API confere a sessão a cada requisição.
--  * `tentativa_acesso`: tentativas de login por código registradas no banco
--    (vale entre instâncias da API), para bloquear força bruta.
--
-- ATENÇÃO ao aplicar em staging/produção: os códigos antigos deixam de valer.
-- O gestor precisa regenerar o código de cada engenheiro e funcionário.

-- 1. Hash do código ────────────────────────────────────────────────────────────
ALTER TABLE public.usuario
  ADD COLUMN IF NOT EXISTS codigo_acesso_hash TEXT,
  ADD COLUMN IF NOT EXISTS codigo_acesso_gerado_em TIMESTAMPTZ;

ALTER TABLE public.funcionario
  ADD COLUMN IF NOT EXISTS codigo_acesso_hash TEXT,
  ADD COLUMN IF NOT EXISTS codigo_acesso_gerado_em TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_usuario_codigo_acesso_hash
  ON public.usuario (codigo_acesso_hash) WHERE codigo_acesso_hash IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_funcionario_codigo_acesso_hash
  ON public.funcionario (codigo_acesso_hash) WHERE codigo_acesso_hash IS NOT NULL;

-- Formato do hash: 64 caracteres hexadecimais (SHA-256).
ALTER TABLE public.usuario DROP CONSTRAINT IF EXISTS usuario_codigo_acesso_hash_formato;
ALTER TABLE public.usuario ADD CONSTRAINT usuario_codigo_acesso_hash_formato
  CHECK (codigo_acesso_hash IS NULL OR codigo_acesso_hash ~ '^[0-9a-f]{64}$');
ALTER TABLE public.funcionario DROP CONSTRAINT IF EXISTS funcionario_codigo_acesso_hash_formato;
ALTER TABLE public.funcionario ADD CONSTRAINT funcionario_codigo_acesso_hash_formato
  CHECK (codigo_acesso_hash IS NULL OR codigo_acesso_hash ~ '^[0-9a-f]{64}$');

-- 2. Remove os códigos em texto puro ───────────────────────────────────────────
ALTER TABLE public.usuario DROP COLUMN IF EXISTS token_acesso;
ALTER TABLE public.funcionario DROP COLUMN IF EXISTS token_acesso;

-- 3. Sessões revogáveis ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sessao (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id       UUID NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  sujeito_tipo     TEXT NOT NULL CHECK (sujeito_tipo IN ('usuario', 'funcionario')),
  usuario_id       UUID REFERENCES public.usuario(id) ON DELETE CASCADE,
  funcionario_id   UUID REFERENCES public.funcionario(id) ON DELETE CASCADE,
  refresh_hash     TEXT NOT NULL CHECK (refresh_hash ~ '^[0-9a-f]{64}$'),
  aparelho         TEXT CHECK (aparelho IS NULL OR length(aparelho) <= 120),
  criada_em        TIMESTAMPTZ NOT NULL DEFAULT now(),
  ultimo_uso_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_em        TIMESTAMPTZ NOT NULL,
  revogada_em      TIMESTAMPTZ,
  motivo_revogacao TEXT,
  CONSTRAINT sessao_sujeito_coerente CHECK (
    (sujeito_tipo = 'usuario'     AND usuario_id IS NOT NULL AND funcionario_id IS NULL) OR
    (sujeito_tipo = 'funcionario' AND funcionario_id IS NOT NULL AND usuario_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_sessao_usuario     ON public.sessao (usuario_id)     WHERE revogada_em IS NULL;
CREATE INDEX IF NOT EXISTS idx_sessao_funcionario ON public.sessao (funcionario_id) WHERE revogada_em IS NULL;

-- 4. Tentativas de acesso por código ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.tentativa_acesso (
  id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chave     TEXT NOT NULL,          -- hash do IP (não guarda o IP em claro)
  sucesso   BOOLEAN NOT NULL,
  criada_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tentativa_acesso_chave ON public.tentativa_acesso (chave, criada_em DESC);

-- 5. Só a API (service_role) acessa estas tabelas ──────────────────────────────
-- RLS ligada e nenhuma policy: anon e authenticated não leem nem escrevem.
ALTER TABLE public.sessao           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tentativa_acesso ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sessao           FROM anon, authenticated;
REVOKE ALL ON public.tentativa_acesso FROM anon, authenticated;

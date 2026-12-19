-- Hotfix de segurança (2026-12-10) — auditoria das 14 falhas.
--
-- P0  Escrita direta nas tabelas antigas. anon e authenticated tinham INSERT,
--     UPDATE, DELETE e TRUNCATE em medicao, pagamento, obra, servico,
--     funcionario, obra_usuario e medicao_historico, com políticas de escrita
--     que só conferiam perfil e obra. Quem tivesse conta no Supabase Auth
--     (GESTOR, FINANCEIRO, COMPRAS) gravava medição com valor livre e alterava
--     valores sem histórico, sem passar pela API.
--     Web e mobile NÃO escrevem no banco direto (só a API, com service_role),
--     então toda escrita direta é revogada. A leitura continua sob RLS.
--
-- P1  O mesmo trabalho podia ser pago duas vezes (períodos sobrepostos) e duas
--     requisições simultâneas criavam pagamentos equivalentes. A identidade
--     do pagamento passa a ser o CONJUNTO DE MEDIÇÕES que ele quita:
--     cada medição entra em no máximo um pagamento vigente (índice único
--     parcial). Pagamento por etapas continua possível: um novo pagamento só
--     leva medições ainda não pagas. Criar e realizar viram funções
--     transacionais com trava por (obra, funcionário).

-- ═════════════════════════════════════════════════════════════════════════════
-- §1  P0 — nenhuma escrita direta de anon/authenticated
-- ═════════════════════════════════════════════════════════════════════════════

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.empresa, public.usuario, public.funcionario, public.obra,
     public.obra_usuario, public.servico, public.medicao,
     public.medicao_historico, public.pagamento
  FROM anon, authenticated;

-- anon não tem sessão: nenhuma leitura direta (as políticas já devolviam vazio).
REVOKE SELECT
  ON public.empresa, public.usuario, public.funcionario, public.obra,
     public.obra_usuario, public.servico, public.medicao,
     public.medicao_historico, public.pagamento
  FROM anon;

-- Políticas de escrita deixam de existir (sem privilégio elas já não valeriam;
-- apagar evita que um GRANT futuro reabra o caminho).
DROP POLICY IF EXISTS "funcionario: gestor cria"                ON public.funcionario;
DROP POLICY IF EXISTS "funcionario: gestor atualiza"            ON public.funcionario;
DROP POLICY IF EXISTS "medicao: engenheiro e gestor criam"      ON public.medicao;
DROP POLICY IF EXISTS "medicao: engenheiro e gestor atualizam"  ON public.medicao;
DROP POLICY IF EXISTS "medicao_historico: insert auditavel"     ON public.medicao_historico;
DROP POLICY IF EXISTS "obra: gestor cria"                       ON public.obra;
DROP POLICY IF EXISTS "obra: gestor atualiza"                   ON public.obra;
DROP POLICY IF EXISTS "obra_usuario: gestor vincula"            ON public.obra_usuario;
DROP POLICY IF EXISTS "obra_usuario: gestor desvincula"         ON public.obra_usuario;
DROP POLICY IF EXISTS "pagamento: gestor e financeiro criam"    ON public.pagamento;
DROP POLICY IF EXISTS "pagamento: gestor e financeiro atualizam" ON public.pagamento;
DROP POLICY IF EXISTS "servico: gestor cria"                    ON public.servico;
DROP POLICY IF EXISTS "servico: gestor atualiza"                ON public.servico;

-- Tabelas criadas daqui em diante (pelo papel das migrations) nascem sem
-- escrita para anon/authenticated e sem leitura para anon.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE SELECT ON TABLES FROM anon;

-- ═════════════════════════════════════════════════════════════════════════════
-- §2  P1 — vínculo medição → pagamento (identidade do que foi pago)
-- ═════════════════════════════════════════════════════════════════════════════

-- Chaves para as FKs compostas: o vínculo só aceita medição da MESMA obra e do
-- MESMO funcionário do pagamento.
ALTER TABLE public.medicao   ADD CONSTRAINT medicao_id_obra_funcionario_key   UNIQUE (id, obra_id, funcionario_id);
ALTER TABLE public.pagamento ADD CONSTRAINT pagamento_id_obra_funcionario_key UNIQUE (id, obra_id, funcionario_id);

CREATE TABLE public.pagamento_medicao (
  pagamento_id   UUID NOT NULL,
  medicao_id     UUID NOT NULL,
  obra_id        UUID NOT NULL,
  funcionario_id UUID NOT NULL,
  valor          NUMERIC(10,2) NOT NULL,
  -- false quando o pagamento é cancelado ou a medição deixa de estar ativa
  -- antes da realização: a medição volta a ficar disponível.
  vigente        BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (pagamento_id, medicao_id),
  FOREIGN KEY (pagamento_id, obra_id, funcionario_id)
    REFERENCES public.pagamento (id, obra_id, funcionario_id),
  FOREIGN KEY (medicao_id, obra_id, funcionario_id)
    REFERENCES public.medicao (id, obra_id, funcionario_id)
);

-- A garantia final contra pagar duas vezes: vale para qualquer caminho de
-- escrita e para qualquer concorrência.
CREATE UNIQUE INDEX pagamento_medicao_uma_vez
  ON public.pagamento_medicao (medicao_id) WHERE vigente;

ALTER TABLE public.pagamento_medicao ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pagamento_medicao FROM PUBLIC, anon, authenticated;

-- O vínculo é histórico: não se apaga e só muda de vigente para não vigente.
CREATE OR REPLACE FUNCTION public.bm_proteger_pagamento_medicao()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.pagamento_id   = OLD.pagamento_id
     AND NEW.medicao_id     = OLD.medicao_id
     AND NEW.obra_id        = OLD.obra_id
     AND NEW.funcionario_id = OLD.funcionario_id
     AND NEW.valor          = OLD.valor
     AND NEW.created_at     = OLD.created_at
     AND OLD.vigente AND NOT NEW.vigente THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION USING
    ERRCODE = 'P0001',
    MESSAGE = format('%s em pagamento_medicao não é permitido (RN-042)', TG_OP),
    HINT = 'O vínculo só pode deixar de ser vigente.';
END;
$$;

CREATE TRIGGER trg_pagamento_medicao_protegido
  BEFORE UPDATE OR DELETE ON public.pagamento_medicao
  FOR EACH ROW EXECUTE FUNCTION public.bm_proteger_pagamento_medicao();
CREATE TRIGGER trg_pagamento_medicao_sem_truncate
  BEFORE TRUNCATE ON public.pagamento_medicao
  FOR EACH STATEMENT EXECUTE FUNCTION public.bm_bloquear_operacao('RN-042');

-- Pagamento cancelado libera as medições que ele levava.
CREATE OR REPLACE FUNCTION public.bm_liberar_medicoes_do_cancelado()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.pagamento_medicao SET vigente = false
   WHERE pagamento_id = NEW.id AND vigente;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_pagamento_cancelado_libera
  AFTER UPDATE OF status ON public.pagamento
  FOR EACH ROW
  WHEN (NEW.status = 'cancelado' AND OLD.status IS DISTINCT FROM 'cancelado')
  EXECUTE FUNCTION public.bm_liberar_medicoes_do_cancelado();

-- Medição já paga (pagamento realizado) não muda valor, quantidade, status nem
-- dono: mudar depois de pago reabriria o mesmo trabalho para outro pagamento.
CREATE OR REPLACE FUNCTION public.bm_proteger_medicao_paga()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (NEW.quantidade, NEW.valor_calculado, NEW.valor_cobranca_calculado, NEW.status,
      NEW.data, NEW.obra_id, NEW.funcionario_id, NEW.servico_id)
     IS DISTINCT FROM
     (OLD.quantidade, OLD.valor_calculado, OLD.valor_cobranca_calculado, OLD.status,
      OLD.data, OLD.obra_id, OLD.funcionario_id, OLD.servico_id)
     AND EXISTS (
       SELECT 1 FROM public.pagamento_medicao pm
         JOIN public.pagamento p ON p.id = pm.pagamento_id
        WHERE pm.medicao_id = OLD.id AND pm.vigente AND p.status = 'realizado') THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'BM_MEDICAO_JA_PAGA: medição incluída em pagamento realizado não pode ser alterada (RN-043)',
      HINT = 'Ajustes entram no próximo período com observação.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_medicao_paga_imutavel
  BEFORE UPDATE ON public.medicao
  FOR EACH ROW EXECUTE FUNCTION public.bm_proteger_medicao_paga();

-- Medição que deixa de estar ativa sai do pagamento PENDENTE que a levava.
CREATE OR REPLACE FUNCTION public.bm_soltar_medicao_inativa()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.pagamento_medicao pm SET vigente = false
    FROM public.pagamento p
   WHERE pm.medicao_id = NEW.id AND pm.vigente
     AND p.id = pm.pagamento_id AND p.status = 'pendente';
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_medicao_inativa_solta
  AFTER UPDATE OF status ON public.medicao
  FOR EACH ROW
  WHEN (OLD.status = 'ativa' AND NEW.status <> 'ativa')
  EXECUTE FUNCTION public.bm_soltar_medicao_inativa();

-- ═════════════════════════════════════════════════════════════════════════════
-- §3  Funções transacionais (só a API, via service_role)
-- ═════════════════════════════════════════════════════════════════════════════

-- Serializa criação e realização por (obra, funcionário). O índice único é a
-- garantia; a trava evita que a 2ª requisição simultânea termine em erro bruto.
CREATE OR REPLACE FUNCTION public.bm_travar_pagamentos(p_obra_id UUID, p_funcionario_id UUID)
RETURNS void
LANGUAGE sql
SET search_path = public
AS $$
  SELECT pg_advisory_xact_lock(hashtextextended('bm_pagamento:' || p_obra_id || ':' || p_funcionario_id, 0));
$$;

-- Medições ativas do período ainda não pagas (prévia e criação usam a mesma regra).
CREATE OR REPLACE FUNCTION public.bm_medicoes_a_pagar(
  p_obra_id UUID, p_inicio DATE, p_fim DATE, p_funcionario_id UUID DEFAULT NULL)
RETURNS TABLE (
  medicao_id UUID, funcionario_id UUID, funcionario_nome TEXT,
  servico_id UUID, servico_nome TEXT, unidade_medida TEXT,
  quantidade NUMERIC, valor_calculado NUMERIC, valor_cobranca_calculado NUMERIC)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT m.id, m.funcionario_id, f.nome, m.servico_id, s.nome, s.unidade_medida,
         m.quantidade, m.valor_calculado, m.valor_cobranca_calculado
    FROM public.medicao m
    JOIN public.funcionario f ON f.id = m.funcionario_id
    JOIN public.servico s     ON s.id = m.servico_id
   WHERE m.obra_id = p_obra_id
     AND (p_funcionario_id IS NULL OR m.funcionario_id = p_funcionario_id)
     AND m.status = 'ativa'
     AND m.data BETWEEN p_inicio AND p_fim
     AND NOT EXISTS (SELECT 1 FROM public.pagamento_medicao pm
                      WHERE pm.medicao_id = m.id AND pm.vigente)
   ORDER BY m.data, m.created_at;
$$;

CREATE OR REPLACE FUNCTION public.bm_criar_pagamento(
  p_obra_id UUID, p_funcionario_id UUID, p_inicio DATE, p_fim DATE,
  p_forma_pagamento TEXT DEFAULT NULL, p_observacao TEXT DEFAULT NULL)
RETURNS public.pagamento
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_pagamento public.pagamento;
  v_ids UUID[];
  v_total NUMERIC(10,2);
BEGIN
  IF p_inicio IS NULL OR p_fim IS NULL OR p_inicio > p_fim THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BM_PERIODO_INVALIDO: início depois do fim';
  END IF;

  PERFORM public.bm_travar_pagamentos(p_obra_id, p_funcionario_id);

  -- FOR SHARE impede que a medição mude de status enquanto entra no pagamento.
  SELECT array_agg(m.id ORDER BY m.id), coalesce(sum(m.valor_calculado), 0)
    INTO v_ids, v_total
    FROM (SELECT m.id, m.valor_calculado
            FROM public.medicao m
           WHERE m.obra_id = p_obra_id AND m.funcionario_id = p_funcionario_id
             AND m.status = 'ativa' AND m.data BETWEEN p_inicio AND p_fim
             AND NOT EXISTS (SELECT 1 FROM public.pagamento_medicao pm
                              WHERE pm.medicao_id = m.id AND pm.vigente)
           FOR SHARE OF m) m;

  IF v_ids IS NULL THEN
    IF EXISTS (SELECT 1 FROM public.medicao m
                WHERE m.obra_id = p_obra_id AND m.funcionario_id = p_funcionario_id
                  AND m.status = 'ativa' AND m.data BETWEEN p_inicio AND p_fim) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001',
        MESSAGE = 'BM_MEDICOES_JA_PAGAS: todas as medições ativas do período já estão em outro pagamento';
    END IF;
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = 'BM_SEM_MEDICOES: nenhuma medição ativa no período';
  END IF;

  INSERT INTO public.pagamento (obra_id, funcionario_id, periodo_inicio, periodo_fim,
                                valor_total, forma_pagamento, observacao, status)
  VALUES (p_obra_id, p_funcionario_id, p_inicio, p_fim, v_total, p_forma_pagamento, p_observacao, 'pendente')
  RETURNING * INTO v_pagamento;

  INSERT INTO public.pagamento_medicao (pagamento_id, medicao_id, obra_id, funcionario_id, valor)
  SELECT v_pagamento.id, m.id, m.obra_id, m.funcionario_id, m.valor_calculado
    FROM public.medicao m WHERE m.id = ANY (v_ids);

  RETURN v_pagamento;
END;
$$;

CREATE OR REPLACE FUNCTION public.bm_realizar_pagamento(
  p_pagamento_id UUID, p_obra_id UUID, p_pago_por UUID, p_forma_pagamento TEXT,
  p_data_pagamento DATE DEFAULT NULL, p_observacao TEXT DEFAULT NULL)
RETURNS public.pagamento
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_pagamento public.pagamento;
  v_total NUMERIC(10,2);
  v_qtd INT;
BEGIN
  -- Trava a linha: duas realizações simultâneas não passam juntas.
  SELECT * INTO v_pagamento FROM public.pagamento
   WHERE id = p_pagamento_id AND obra_id = p_obra_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BM_PAGAMENTO_NAO_ENCONTRADO';
  END IF;
  IF v_pagamento.status = 'realizado' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BM_PAGAMENTO_JA_REALIZADO';
  END IF;
  IF v_pagamento.status = 'cancelado' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BM_PAGAMENTO_CANCELADO';
  END IF;

  PERFORM public.bm_travar_pagamentos(v_pagamento.obra_id, v_pagamento.funcionario_id);

  -- Comportamento mantido: medições aprovadas depois do lançamento, dentro do
  -- período e ainda não pagas, entram no momento da realização.
  INSERT INTO public.pagamento_medicao (pagamento_id, medicao_id, obra_id, funcionario_id, valor)
  SELECT v_pagamento.id, m.id, m.obra_id, m.funcionario_id, m.valor_calculado
    FROM public.medicao m
   WHERE m.obra_id = v_pagamento.obra_id AND m.funcionario_id = v_pagamento.funcionario_id
     AND m.status = 'ativa'
     AND m.data BETWEEN v_pagamento.periodo_inicio AND v_pagamento.periodo_fim
     AND NOT EXISTS (SELECT 1 FROM public.pagamento_medicao pm
                      WHERE pm.medicao_id = m.id AND pm.vigente)
  ON CONFLICT DO NOTHING;

  SELECT count(*), coalesce(sum(pm.valor), 0) INTO v_qtd, v_total
    FROM public.pagamento_medicao pm
    JOIN public.medicao m ON m.id = pm.medicao_id
   WHERE pm.pagamento_id = v_pagamento.id AND pm.vigente AND m.status = 'ativa';

  IF v_qtd = 0 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = 'BM_SEM_MEDICOES: o pagamento não tem medição ativa a quitar';
  END IF;

  UPDATE public.pagamento
     SET status = 'realizado', pago_por = p_pago_por,
         data_pagamento = coalesce(p_data_pagamento, current_date),
         forma_pagamento = p_forma_pagamento, observacao = p_observacao,
         valor_total = v_total
   WHERE id = v_pagamento.id
  RETURNING * INTO v_pagamento;

  RETURN v_pagamento;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.bm_proteger_pagamento_medicao()   FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bm_liberar_medicoes_do_cancelado() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bm_proteger_medicao_paga()        FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bm_soltar_medicao_inativa()       FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bm_travar_pagamentos(UUID, UUID)  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bm_medicoes_a_pagar(UUID, DATE, DATE, UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bm_criar_pagamento(UUID, UUID, DATE, DATE, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bm_realizar_pagamento(UUID, UUID, UUID, TEXT, DATE, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bm_travar_pagamentos(UUID, UUID)  TO service_role;
GRANT EXECUTE ON FUNCTION public.bm_medicoes_a_pagar(UUID, DATE, DATE, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.bm_criar_pagamento(UUID, UUID, DATE, DATE, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.bm_realizar_pagamento(UUID, UUID, UUID, TEXT, DATE, TEXT) TO service_role;

-- ═════════════════════════════════════════════════════════════════════════════
-- §4  Dados existentes: vincula as medições aos pagamentos já lançados
-- ═════════════════════════════════════════════════════════════════════════════
-- Realizados primeiro, depois pendentes, cada grupo por ordem de criação. Se
-- dois pagamentos antigos se sobrepõem, a medição fica com o primeiro; o
-- pendente que ficar sem medição não pode mais ser realizado (BM_SEM_MEDICOES),
-- o que impede o pagamento em dobro que já estava lançado.
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT p.id, p.obra_id, p.funcionario_id, p.periodo_inicio, p.periodo_fim
             FROM public.pagamento p
            WHERE p.status IN ('realizado', 'pendente')
            ORDER BY (p.status = 'realizado') DESC, p.created_at, p.id
  LOOP
    INSERT INTO public.pagamento_medicao (pagamento_id, medicao_id, obra_id, funcionario_id, valor)
    SELECT r.id, m.id, m.obra_id, m.funcionario_id, m.valor_calculado
      FROM public.medicao m
     WHERE m.obra_id = r.obra_id AND m.funcionario_id = r.funcionario_id
       AND m.status = 'ativa' AND m.data BETWEEN r.periodo_inicio AND r.periodo_fim
       AND NOT EXISTS (SELECT 1 FROM public.pagamento_medicao pm
                        WHERE pm.medicao_id = m.id AND pm.vigente);
  END LOOP;
END;
$$;

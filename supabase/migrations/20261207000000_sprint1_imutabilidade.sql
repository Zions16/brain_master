-- Sprint 1 · S7 — Imutabilidade garantida pelo banco
--
-- A API usa a service_role, que ignora RLS. Por isso RN-002, RN-040 e RN-041
-- passam a ser garantidas por triggers, que valem para QUALQUER papel
-- (service_role, postgres via API, authenticated). Só um superusuário que
-- desabilite os triggers consegue contornar — isso não acontece pela aplicação.
--
-- RN-002  medicao nunca é apagada (cancelar com motivo no histórico)
-- RN-040  medicao_historico é append-only (sem UPDATE e sem DELETE)
-- RN-041  pagamento 'realizado' é imutável (sem UPDATE e sem DELETE)
--
-- TRUNCATE não dispara triggers de linha: um trigger de instrução bloqueia
-- TRUNCATE nas três tabelas.

CREATE OR REPLACE FUNCTION public.bm_bloquear_operacao()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION USING
    ERRCODE = 'P0001',
    MESSAGE = format('%s em %s não é permitido (%s)', TG_OP, TG_TABLE_NAME, TG_ARGV[0]),
    HINT = 'Regra de integridade do Brain Master; registre a mudança como novo evento.';
END;
$$;

CREATE OR REPLACE FUNCTION public.bm_proteger_pagamento_realizado()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.status = 'realizado' THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = format('%s em pagamento realizado não é permitido (RN-041)', TG_OP),
      HINT = 'Ajustes entram no próximo período com observação.';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

-- RN-002 ─────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_medicao_sem_delete ON public.medicao;
CREATE TRIGGER trg_medicao_sem_delete
  BEFORE DELETE ON public.medicao
  FOR EACH ROW EXECUTE FUNCTION public.bm_bloquear_operacao('RN-002');

DROP TRIGGER IF EXISTS trg_medicao_sem_truncate ON public.medicao;
CREATE TRIGGER trg_medicao_sem_truncate
  BEFORE TRUNCATE ON public.medicao
  FOR EACH STATEMENT EXECUTE FUNCTION public.bm_bloquear_operacao('RN-002');

-- RN-040 ─────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_historico_append_only ON public.medicao_historico;
CREATE TRIGGER trg_historico_append_only
  BEFORE UPDATE OR DELETE ON public.medicao_historico
  FOR EACH ROW EXECUTE FUNCTION public.bm_bloquear_operacao('RN-040');

DROP TRIGGER IF EXISTS trg_historico_sem_truncate ON public.medicao_historico;
CREATE TRIGGER trg_historico_sem_truncate
  BEFORE TRUNCATE ON public.medicao_historico
  FOR EACH STATEMENT EXECUTE FUNCTION public.bm_bloquear_operacao('RN-040');

-- RN-041 ─────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_pagamento_realizado_imutavel ON public.pagamento;
CREATE TRIGGER trg_pagamento_realizado_imutavel
  BEFORE UPDATE OR DELETE ON public.pagamento
  FOR EACH ROW EXECUTE FUNCTION public.bm_proteger_pagamento_realizado();

DROP TRIGGER IF EXISTS trg_pagamento_sem_truncate ON public.pagamento;
CREATE TRIGGER trg_pagamento_sem_truncate
  BEFORE TRUNCATE ON public.pagamento
  FOR EACH STATEMENT EXECUTE FUNCTION public.bm_bloquear_operacao('RN-041');

-- As funções de trigger não devem ser chamadas diretamente por clientes.
REVOKE EXECUTE ON FUNCTION public.bm_bloquear_operacao() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bm_proteger_pagamento_realizado() FROM PUBLIC, anon, authenticated;

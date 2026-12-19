-- ═════════════════════════════════════════════════════════════════════════════
-- Hotfix P0+P1 — finalização (decisões D1 e D2 aprovadas em 2026-12-11)
--
-- §1  D1 — correção de medição gera NOVA VERSÃO (RN-003). A original fica
--          `corrigida` e é preservada; a nova versão nasce `pendente_aprovacao`
--          e só entra em pagamento depois de aprovada (vira `ativa`).
-- §2  D2 — fim da recursão 42P17 entre as políticas de leitura de `obra` e
--          `obra_usuario`, sem afrouxar o isolamento entre empresas.
-- ═════════════════════════════════════════════════════════════════════════════

-- ═════════════════════════════════════════════════════════════════════════════
-- §1  D1 — versões de medição
-- ═════════════════════════════════════════════════════════════════════════════

-- Medição que esta substitui. A FK composta garante a MESMA obra e o MESMO
-- funcionário da original; o serviço é conferido no gatilho abaixo.
ALTER TABLE public.medicao ADD COLUMN substitui_id UUID;
ALTER TABLE public.medicao
  ADD CONSTRAINT medicao_substitui_fkey
  FOREIGN KEY (substitui_id, obra_id, funcionario_id)
  REFERENCES public.medicao (id, obra_id, funcionario_id);
ALTER TABLE public.medicao
  ADD CONSTRAINT medicao_substitui_outra CHECK (substitui_id IS NULL OR substitui_id <> id);

-- Uma medição tem no máximo UMA versão seguinte: a cadeia de versões é linear,
-- e duas correções simultâneas da mesma medição não passam juntas.
CREATE UNIQUE INDEX medicao_uma_versao_seguinte
  ON public.medicao (substitui_id) WHERE substitui_id IS NOT NULL;

-- Regras de versão (valem para qualquer caminho de escrita, inclusive service_role):
--   * `corrigida` e `cancelada` são estados finais: a linha não muda mais (RN-044);
--   * `substitui_id` não muda depois de gravado;
--   * uma versão nova só pode substituir medição já `corrigida`, do mesmo serviço.
-- Com isso, numa cadeia de versões só a última pode estar `ativa`: a original
-- e a corrigida nunca ficam pagáveis ao mesmo tempo.
CREATE OR REPLACE FUNCTION public.bm_proteger_versao_medicao()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_anterior public.medicao;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IN ('corrigida', 'cancelada') AND NEW IS DISTINCT FROM OLD THEN
      RAISE EXCEPTION USING
        ERRCODE = 'P0001',
        MESSAGE = format('BM_MEDICAO_ENCERRADA: medição %s não pode ser alterada (RN-044)', OLD.status),
        HINT = 'Corrija ou cancele a versão vigente da medição.';
    END IF;
    IF NEW.substitui_id IS DISTINCT FROM OLD.substitui_id THEN
      RAISE EXCEPTION USING
        ERRCODE = 'P0001',
        MESSAGE = 'BM_MEDICAO_ENCERRADA: a versão anterior de uma medição não pode ser trocada (RN-044)';
    END IF;
    RETURN NEW;
  END IF;

  -- INSERT
  IF NEW.substitui_id IS NOT NULL THEN
    SELECT * INTO v_anterior FROM public.medicao WHERE id = NEW.substitui_id;
    IF v_anterior.status IS DISTINCT FROM 'corrigida' OR v_anterior.servico_id <> NEW.servico_id THEN
      RAISE EXCEPTION USING
        ERRCODE = 'P0001',
        MESSAGE = 'BM_VERSAO_INVALIDA: a nova versão só substitui medição corrigida do mesmo serviço (RN-044)';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_medicao_versao
  BEFORE INSERT OR UPDATE ON public.medicao
  FOR EACH ROW EXECUTE FUNCTION public.bm_proteger_versao_medicao();

-- Só medição ATIVA entra em pagamento (RN-004), por qualquer caminho: versão
-- original corrigida, versão nova ainda não aprovada e medição cancelada nunca
-- são vinculadas a um pagamento.
CREATE OR REPLACE FUNCTION public.bm_vinculo_exige_medicao_ativa()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.medicao WHERE id = NEW.medicao_id AND status = 'ativa') THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'BM_MEDICAO_NAO_ATIVA: só medição ativa (aprovada) entra em pagamento (RN-004)';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_pagamento_medicao_so_ativa
  BEFORE INSERT ON public.pagamento_medicao
  FOR EACH ROW EXECUTE FUNCTION public.bm_vinculo_exige_medicao_ativa();

-- Correção atômica (só a API, via service_role).
-- Preço: RN-001 proíbe recalcular com reajuste posterior. A medição não guarda o
-- preço unitário; usa-se o preço atual do serviço só se ele reproduz o valor
-- original; senão, o preço implícito da original (valor ÷ quantidade).
CREATE OR REPLACE FUNCTION public.bm_corrigir_medicao(
  p_medicao_id UUID, p_obra_id UUID, p_quantidade NUMERIC, p_motivo TEXT, p_usuario UUID)
RETURNS public.medicao
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_orig public.medicao;
  v_nova public.medicao;
  v_serv public.servico;
  v_preco NUMERIC;
  v_preco_cob NUMERIC;
  v_valor NUMERIC(10,2);
  v_valor_cob NUMERIC(10,2);
BEGIN
  -- Trava a original: duas correções simultâneas não geram duas versões.
  SELECT * INTO v_orig FROM public.medicao
   WHERE id = p_medicao_id AND obra_id = p_obra_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BM_MEDICAO_NAO_ENCONTRADA';
  END IF;
  IF v_orig.status = 'cancelada' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BM_MEDICAO_CANCELADA: medição cancelada não pode ser corrigida';
  END IF;
  IF v_orig.status = 'corrigida' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BM_MEDICAO_SUBSTITUIDA: corrija a versão mais recente da medição';
  END IF;
  IF EXISTS (SELECT 1 FROM public.pagamento_medicao pm
               JOIN public.pagamento p ON p.id = pm.pagamento_id
              WHERE pm.medicao_id = v_orig.id AND pm.vigente AND p.status = 'realizado') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = 'BM_MEDICAO_JA_PAGA: medição incluída em pagamento realizado não pode ser alterada (RN-043)';
  END IF;
  IF p_quantidade IS NULL OR p_quantidade <= 0 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BM_QUANTIDADE_INVALIDA: a quantidade deve ser maior que zero';
  END IF;
  IF p_quantidade = v_orig.quantidade THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BM_QUANTIDADE_INVALIDA: a quantidade corrigida é igual à original';
  END IF;

  SELECT * INTO v_serv FROM public.servico WHERE id = v_orig.servico_id;

  v_preco := CASE WHEN round(v_orig.quantidade * v_serv.valor_pagamento, 2) = v_orig.valor_calculado
                  THEN v_serv.valor_pagamento
                  ELSE v_orig.valor_calculado / v_orig.quantidade END;
  v_valor := round(p_quantidade * v_preco, 2);

  IF v_orig.valor_cobranca_calculado IS NOT NULL THEN
    v_preco_cob := CASE WHEN v_serv.valor_cobranca IS NOT NULL
                         AND round(v_orig.quantidade * v_serv.valor_cobranca, 2) = v_orig.valor_cobranca_calculado
                        THEN v_serv.valor_cobranca
                        ELSE v_orig.valor_cobranca_calculado / v_orig.quantidade END;
    v_valor_cob := round(p_quantidade * v_preco_cob, 2);
  END IF;

  -- A original é preservada; só o status muda. Se ela estava num pagamento
  -- PENDENTE, o gatilho trg_medicao_inativa_solta a retira dele.
  UPDATE public.medicao SET status = 'corrigida' WHERE id = v_orig.id;

  INSERT INTO public.medicao (obra_id, funcionario_id, servico_id, data, quantidade,
                              valor_calculado, valor_cobranca_calculado, medido_por,
                              status, observacao, substitui_id)
  VALUES (v_orig.obra_id, v_orig.funcionario_id, v_orig.servico_id, v_orig.data, p_quantidade,
          v_valor, v_valor_cob, p_usuario, 'pendente_aprovacao', v_orig.observacao, v_orig.id)
  RETURNING * INTO v_nova;

  -- Histórico append-only (RN-040) nas duas versões.
  INSERT INTO public.medicao_historico (medicao_id, alterado_por, campo_alterado, valor_anterior, valor_novo, motivo)
  VALUES
    (v_orig.id, p_usuario, 'status',          v_orig.status,                 'corrigida',                p_motivo),
    (v_orig.id, p_usuario, 'quantidade',      v_orig.quantidade::text,       p_quantidade::text,         p_motivo),
    (v_orig.id, p_usuario, 'valor_calculado', v_orig.valor_calculado::text,  v_valor::text,              p_motivo),
    (v_orig.id, p_usuario, 'substituida_por', v_orig.id::text,               v_nova.id::text,            p_motivo),
    (v_nova.id, p_usuario, 'substitui_id',    v_orig.id::text,               v_nova.id::text,            p_motivo),
    (v_nova.id, p_usuario, 'status',          '',                            'pendente_aprovacao',       p_motivo);

  RETURN v_nova;
END;
$$;

-- Todas as versões de uma medição (da original à mais recente), para o histórico.
CREATE OR REPLACE FUNCTION public.bm_versoes_medicao(p_medicao_id UUID)
RETURNS TABLE (medicao_id UUID, versao INT, status TEXT)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH RECURSIVE
  raiz AS (
    SELECT m.id, m.substitui_id, 0 AS passo FROM public.medicao m WHERE m.id = p_medicao_id
    UNION ALL
    SELECT m.id, m.substitui_id, r.passo + 1
      FROM public.medicao m JOIN raiz r ON m.id = r.substitui_id
     WHERE r.passo < 1000
  ),
  cadeia AS (
    SELECT m.id, m.status, 1 AS versao
      FROM public.medicao m
     WHERE m.id = (SELECT id FROM raiz ORDER BY passo DESC LIMIT 1)
    UNION ALL
    SELECT m.id, m.status, c.versao + 1
      FROM public.medicao m JOIN cadeia c ON m.substitui_id = c.id
     WHERE c.versao < 1000
  )
  SELECT id, versao, status FROM cadeia ORDER BY versao;
$$;

REVOKE EXECUTE ON FUNCTION public.bm_proteger_versao_medicao()       FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bm_vinculo_exige_medicao_ativa()   FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bm_corrigir_medicao(UUID, UUID, NUMERIC, TEXT, UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bm_versoes_medicao(UUID)           FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bm_corrigir_medicao(UUID, UUID, NUMERIC, TEXT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.bm_versoes_medicao(UUID)           TO service_role;

-- ═════════════════════════════════════════════════════════════════════════════
-- §2  D2 — recursão 42P17 entre `obra` e `obra_usuario`
-- ═════════════════════════════════════════════════════════════════════════════
-- A política de `obra` lia `obra_usuario`, e a de `obra_usuario` lia `obra`:
-- cada leitura disparava a política da outra tabela, sem fim. As duas passam a
-- consultar funções SECURITY DEFINER (leem as tabelas sem reaplicar RLS), com:
--   * search_path fixo (pg_catalog, public) e nomes qualificados;
--   * identidade SEMPRE de auth.uid() — nenhum parâmetro escolhe usuário ou
--     empresa; o único parâmetro é a obra, e a resposta é só verdadeiro/falso;
--   * empresa conferida em todos os caminhos (get_minha_empresa());
--   * EXECUTE só para authenticated e service_role (anon e PUBLIC revogados).

CREATE OR REPLACE FUNCTION public.bm_obra_da_minha_empresa(p_obra_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.obra o
     WHERE o.id = p_obra_id
       AND o.empresa_id = public.get_minha_empresa());
$$;

CREATE OR REPLACE FUNCTION public.bm_vinculado_a_obra(p_obra_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.obra_usuario ou
      JOIN public.obra o ON o.id = ou.obra_id
     WHERE ou.obra_id = p_obra_id
       AND ou.usuario_id = auth.uid()
       AND o.empresa_id = public.get_minha_empresa());
$$;

REVOKE ALL ON FUNCTION public.bm_obra_da_minha_empresa(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bm_vinculado_a_obra(UUID)      FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bm_obra_da_minha_empresa(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.bm_vinculado_a_obra(UUID)      TO authenticated, service_role;

-- Mesmas permissões de antes (GESTOR/FINANCEIRO: todas as obras da empresa;
-- ENGENHEIRO/COMPRAS: só as vinculadas), agora também presas à empresa.
DROP POLICY "obra: engenheiro compras veem vinculadas" ON public.obra;
CREATE POLICY "obra: engenheiro compras veem vinculadas" ON public.obra
  FOR SELECT TO authenticated
  USING (public.get_meu_perfil() IN ('ENGENHEIRO', 'COMPRAS')
         AND empresa_id = public.get_minha_empresa()
         AND public.bm_vinculado_a_obra(id));

DROP POLICY "obra: gestor financeiro veem todas" ON public.obra;
CREATE POLICY "obra: gestor financeiro veem todas" ON public.obra
  FOR SELECT TO authenticated
  USING (empresa_id = public.get_minha_empresa()
         AND public.get_meu_perfil() IN ('GESTOR', 'FINANCEIRO'));

-- Mesmo alcance de antes: vínculos das obras da própria empresa.
DROP POLICY "obra_usuario: ve vinculos da empresa" ON public.obra_usuario;
CREATE POLICY "obra_usuario: ve vinculos da empresa" ON public.obra_usuario
  FOR SELECT TO authenticated
  USING (public.bm_obra_da_minha_empresa(obra_id));

-- obra_vinculada() (usada por medicao, servico, pagamento e histórico) aceitava
-- qualquer vínculo em obra_usuario, sem conferir a empresa da obra. Hoje só a
-- API grava vínculos, mas a regra de leitura não deve depender disso.
CREATE OR REPLACE FUNCTION public.obra_vinculada(p_obra_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    EXISTS (
      SELECT 1 FROM public.obra
       WHERE id = p_obra_id
         AND empresa_id = public.get_minha_empresa()
         AND public.get_meu_perfil() IN ('GESTOR', 'FINANCEIRO'))
    OR
    public.bm_vinculado_a_obra(p_obra_id);
$$;

-- Central de Importação · Etapa 2/3 — núcleo contratual (ADR-011, 2026-12-10)
--
-- Destinos dos dados extraídos pelo pacote @brain-master/importacao:
--   cliente → contrato → local (bloco/torre/…) → contrato_item → boletim_medicao → boletim_item
--   documento_fiscal (NFS-e)
-- e a rastreabilidade da origem: arquivo → importacao.
--
-- Regras garantidas PELO BANCO (valem também para a service_role da API):
--   1. Isolamento: toda tabela tem empresa_id e as referências entre elas são
--      chaves estrangeiras COMPOSTAS (empresa_id, id): um registro nunca aponta
--      para outro de outra empresa.
--   2. Integridade: item de boletim só de item do MESMO contrato; item de
--      contrato só em local da MESMA obra do contrato.
--   3. Precisão (decisão D1): preço unitário numeric(20,10), quantidade
--      numeric(18,6), dinheiro numeric(16,2). Valor da linha = round(qtd × preço, 2)
--      calculado pelo banco (coluna gerada; round em numeric arredonda o meio
--      para longe do zero, igual ao pacote de importação).
--   4. Boletim aprovado é imutável: só pode ser cancelado, com motivo; nunca
--      apagado. Itens de boletim aprovado/cancelado não mudam.
--   5. Preço e quantidade de item de contrato que já tem medição aprovada não mudam.
--   6. Dados fiscais de uma NF registrada não mudam (só situação e vínculos).
--   7. Histórico append-only de toda alteração (auditoria_contratual).
--   8. Acesso direto (anon key + JWT): só leitura, só GESTOR/FINANCEIRO da própria
--      empresa. Toda escrita passa pela API (autoridade final, matriz de permissões).

-- ── 0. Chaves compostas em obra (para as FKs por empresa) ─────────────────────
ALTER TABLE public.obra DROP CONSTRAINT IF EXISTS obra_empresa_id_id_key;
ALTER TABLE public.obra ADD CONSTRAINT obra_empresa_id_id_key UNIQUE (empresa_id, id);

-- ── 1. Rastreabilidade: arquivo e importação ──────────────────────────────────
CREATE TABLE public.arquivo (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     UUID NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  nome_original  TEXT NOT NULL CHECK (length(nome_original) BETWEEN 1 AND 255),
  formato        TEXT NOT NULL CHECK (formato IN ('xlsx', 'csv', 'pdf')),
  tamanho        INTEGER NOT NULL CHECK (tamanho > 0 AND tamanho <= 20971520),
  sha256         TEXT NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  caminho_storage TEXT,
  enviado_por    UUID NOT NULL REFERENCES public.usuario(id),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, id),
  UNIQUE (empresa_id, sha256)
);

CREATE TABLE public.importacao (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     UUID NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  arquivo_id     UUID NOT NULL,
  tipo_documento TEXT NOT NULL CHECK (tipo_documento IN ('boletim_medicao', 'documento_fiscal', 'desconhecido')),
  status         TEXT NOT NULL DEFAULT 'em_revisao'
                   CHECK (status IN ('em_revisao', 'aprovada', 'descartada')),
  -- resultado da análise (ResultadoAnalise do pacote): alertas, registros sugeridos e origens
  analise        JSONB NOT NULL,
  versao_analisador TEXT NOT NULL,
  pronto_para_aprovar BOOLEAN NOT NULL,
  criado_por     UUID NOT NULL REFERENCES public.usuario(id),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  decidido_por   UUID REFERENCES public.usuario(id),
  decidido_em    TIMESTAMPTZ,
  motivo_descarte TEXT,
  UNIQUE (empresa_id, id),
  FOREIGN KEY (empresa_id, arquivo_id) REFERENCES public.arquivo(empresa_id, id),
  CONSTRAINT importacao_decisao CHECK (
    (status = 'em_revisao' AND decidido_por IS NULL AND decidido_em IS NULL)
    OR (status <> 'em_revisao' AND decidido_por IS NOT NULL AND decidido_em IS NOT NULL)
  ),
  -- coalesce: length(NULL) >= 3 é NULL, e CHECK aceita NULL — sem ele, motivo nulo passaria
  CONSTRAINT importacao_descarte_com_motivo CHECK (status <> 'descartada' OR coalesce(length(trim(motivo_descarte)), 0) >= 3)
);
CREATE INDEX idx_importacao_empresa ON public.importacao (empresa_id, criado_em DESC);

-- ── 2. Cliente ────────────────────────────────────────────────────────────────
CREATE TABLE public.cliente (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     UUID NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  razao_social   TEXT NOT NULL CHECK (length(trim(razao_social)) >= 2),
  nome_fantasia  TEXT,
  documento      TEXT CHECK (documento ~ '^([0-9]{11}|[0-9]{14})$'),   -- CPF ou CNPJ, só dígitos
  endereco       TEXT,
  ativo          BOOLEAN NOT NULL DEFAULT TRUE,
  origem_importacao_id UUID,
  origem         JSONB,
  criado_por     UUID NOT NULL REFERENCES public.usuario(id),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_por UUID NOT NULL REFERENCES public.usuario(id),
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, id),
  FOREIGN KEY (empresa_id, origem_importacao_id) REFERENCES public.importacao(empresa_id, id)
);
CREATE UNIQUE INDEX idx_cliente_documento ON public.cliente (empresa_id, documento) WHERE documento IS NOT NULL;

-- ── 3. Contrato (valores de VENDA ao cliente; custo interno não entra aqui) ───
CREATE TABLE public.contrato (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     UUID NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  obra_id        UUID NOT NULL,
  cliente_id     UUID NOT NULL,
  numero         TEXT NOT NULL CHECK (length(trim(numero)) >= 1),
  numero_pedido  TEXT,
  codigo_obra_cliente TEXT,
  descricao      TEXT,
  -- valor informado no documento (cabeçalho); o valor dos itens é sempre calculado
  valor_informado NUMERIC(16,2) CHECK (valor_informado >= 0),
  data_inicio    DATE,
  data_fim       DATE,
  status         TEXT NOT NULL DEFAULT 'rascunho'
                   CHECK (status IN ('rascunho', 'vigente', 'encerrado', 'cancelado')),
  observacao     TEXT,
  origem_importacao_id UUID,
  origem         JSONB,
  criado_por     UUID NOT NULL REFERENCES public.usuario(id),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_por UUID NOT NULL REFERENCES public.usuario(id),
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, id),
  UNIQUE (id, obra_id),
  UNIQUE (empresa_id, numero),
  FOREIGN KEY (empresa_id, obra_id)    REFERENCES public.obra(empresa_id, id),
  FOREIGN KEY (empresa_id, cliente_id) REFERENCES public.cliente(empresa_id, id),
  FOREIGN KEY (empresa_id, origem_importacao_id) REFERENCES public.importacao(empresa_id, id),
  CONSTRAINT contrato_datas CHECK (data_fim IS NULL OR data_inicio IS NULL OR data_fim >= data_inicio)
);
CREATE INDEX idx_contrato_obra ON public.contrato (obra_id);

-- Composição informada (material × mão de obra): referência do documento, não é custo nem preço.
CREATE TABLE public.contrato_composicao (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     UUID NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  contrato_id    UUID NOT NULL,
  componente     TEXT NOT NULL CHECK (componente IN ('material', 'mao_obra', 'total', 'outro')),
  descricao      TEXT NOT NULL,
  valor          NUMERIC(16,2),
  percentual     NUMERIC(9,6),
  ordem          INTEGER NOT NULL DEFAULT 0,
  origem         JSONB,
  FOREIGN KEY (empresa_id, contrato_id) REFERENCES public.contrato(empresa_id, id) ON DELETE CASCADE
);

-- ── 4. Local da obra (bloco, torre, pavimento…) — hierárquico ─────────────────
CREATE TABLE public.local (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     UUID NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  obra_id        UUID NOT NULL,
  pai_id         UUID,
  tipo           TEXT NOT NULL CHECK (tipo IN ('bloco', 'torre', 'pavimento', 'setor', 'etapa', 'casa', 'grupo', 'unidade', 'outro')),
  nome           TEXT NOT NULL CHECK (length(trim(nome)) >= 1),
  ordem          INTEGER NOT NULL DEFAULT 0,
  origem_importacao_id UUID,
  origem         JSONB,
  criado_por     UUID NOT NULL REFERENCES public.usuario(id),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_por UUID NOT NULL REFERENCES public.usuario(id),
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, id),
  UNIQUE (obra_id, id),
  FOREIGN KEY (empresa_id, obra_id) REFERENCES public.obra(empresa_id, id),
  FOREIGN KEY (obra_id, pai_id)     REFERENCES public.local(obra_id, id),   -- pai na mesma obra
  FOREIGN KEY (empresa_id, origem_importacao_id) REFERENCES public.importacao(empresa_id, id),
  CONSTRAINT local_nao_e_pai_de_si CHECK (pai_id IS NULL OR pai_id <> id)
);
CREATE UNIQUE INDEX idx_local_nome ON public.local (obra_id, pai_id, upper(trim(nome))) NULLS NOT DISTINCT;

-- ── 5. Item de contrato ───────────────────────────────────────────────────────
CREATE TABLE public.contrato_item (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     UUID NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  contrato_id    UUID NOT NULL,
  obra_id        UUID NOT NULL,                -- = obra do contrato (garantido por FK)
  local_id       UUID,
  codigo_origem  TEXT,                         -- "1".."17" na planilha, recomeça por bloco
  descricao      TEXT NOT NULL CHECK (length(trim(descricao)) >= 2),
  unidade        TEXT NOT NULL CHECK (unidade IN ('M2','ML','M3','UN','KG','HORA','PECA','T','VB','CJ','MES','L','PT','DIA')),
  unidade_original TEXT,
  quantidade_contratada NUMERIC(18,6) NOT NULL CHECK (quantidade_contratada >= 0),
  preco_unitario NUMERIC(20,10) NOT NULL CHECK (preco_unitario >= 0),
  valor_contratado NUMERIC(16,2) GENERATED ALWAYS AS (round(quantidade_contratada * preco_unitario, 2)) STORED,
  ordem          INTEGER NOT NULL DEFAULT 0,
  origem_importacao_id UUID,
  origem         JSONB,
  criado_por     UUID NOT NULL REFERENCES public.usuario(id),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_por UUID NOT NULL REFERENCES public.usuario(id),
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, id),
  UNIQUE (contrato_id, id),
  FOREIGN KEY (empresa_id, contrato_id) REFERENCES public.contrato(empresa_id, id),
  FOREIGN KEY (contrato_id, obra_id)    REFERENCES public.contrato(id, obra_id),
  FOREIGN KEY (obra_id, local_id)       REFERENCES public.local(obra_id, id),
  FOREIGN KEY (empresa_id, origem_importacao_id) REFERENCES public.importacao(empresa_id, id)
);
-- nunca dois itens com o mesmo código no mesmo local do contrato (base da prevenção de duplicidade)
CREATE UNIQUE INDEX idx_contrato_item_codigo ON public.contrato_item (contrato_id, local_id, codigo_origem)
  NULLS NOT DISTINCT WHERE codigo_origem IS NOT NULL;

-- ── 6. Boletim de medição (medição do CLIENTE; ≠ medicao = produção do funcionário) ─
CREATE TABLE public.boletim_medicao (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     UUID NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  contrato_id    UUID NOT NULL,
  numero         INTEGER NOT NULL CHECK (numero >= 1),
  periodo_inicio DATE,
  periodo_fim    DATE,
  data_medicao   DATE,
  status         TEXT NOT NULL DEFAULT 'rascunho'
                   CHECK (status IN ('rascunho', 'aprovado', 'cancelado')),
  aprovado_por   UUID REFERENCES public.usuario(id),
  aprovado_em    TIMESTAMPTZ,
  cancelado_por  UUID REFERENCES public.usuario(id),
  cancelado_em   TIMESTAMPTZ,
  motivo_cancelamento TEXT,
  observacao     TEXT,
  origem_importacao_id UUID,
  origem         JSONB,
  criado_por     UUID NOT NULL REFERENCES public.usuario(id),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_por UUID NOT NULL REFERENCES public.usuario(id),
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, id),
  UNIQUE (id, contrato_id),
  FOREIGN KEY (empresa_id, contrato_id) REFERENCES public.contrato(empresa_id, id),
  FOREIGN KEY (empresa_id, origem_importacao_id) REFERENCES public.importacao(empresa_id, id),
  CONSTRAINT boletim_periodo CHECK (periodo_fim IS NULL OR periodo_inicio IS NULL OR periodo_fim >= periodo_inicio),
  CONSTRAINT boletim_aprovacao CHECK ((aprovado_em IS NULL) = (aprovado_por IS NULL)),
  CONSTRAINT boletim_aprovado_tem_aprovador CHECK (status <> 'aprovado' OR aprovado_em IS NOT NULL),
  CONSTRAINT boletim_cancelado_com_motivo CHECK (
    status <> 'cancelado' OR (cancelado_por IS NOT NULL AND cancelado_em IS NOT NULL AND coalesce(length(trim(motivo_cancelamento)), 0) >= 3)
  )
);
-- um número de medição por contrato (os cancelados liberam o número)
CREATE UNIQUE INDEX idx_boletim_numero ON public.boletim_medicao (contrato_id, numero) WHERE status <> 'cancelado';

CREATE TABLE public.boletim_item (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     UUID NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  boletim_id     UUID NOT NULL,
  contrato_id    UUID NOT NULL,
  contrato_item_id UUID NOT NULL,
  qtd_acumulada_anterior NUMERIC(18,6) NOT NULL DEFAULT 0 CHECK (qtd_acumulada_anterior >= 0),
  qtd_periodo    NUMERIC(18,6) NOT NULL CHECK (qtd_periodo >= 0),
  -- cópia do preço do item no momento da medição (preenchida pelo banco, nunca pelo cliente)
  preco_unitario NUMERIC(20,10) NOT NULL,
  valor_periodo  NUMERIC(16,2) GENERATED ALWAYS AS (round(qtd_periodo * preco_unitario, 2)) STORED,
  origem         JSONB,
  criado_por     UUID NOT NULL REFERENCES public.usuario(id),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_por UUID NOT NULL REFERENCES public.usuario(id),
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (boletim_id, contrato_item_id),
  FOREIGN KEY (empresa_id, boletim_id)      REFERENCES public.boletim_medicao(empresa_id, id),
  FOREIGN KEY (boletim_id, contrato_id)     REFERENCES public.boletim_medicao(id, contrato_id),
  FOREIGN KEY (contrato_id, contrato_item_id) REFERENCES public.contrato_item(contrato_id, id)
);

-- ── 7. Documento fiscal (NFS-e) ───────────────────────────────────────────────
CREATE TABLE public.documento_fiscal (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     UUID NOT NULL REFERENCES public.empresa(id) ON DELETE CASCADE,
  tipo           TEXT NOT NULL DEFAULT 'nfse' CHECK (tipo IN ('nfse')),
  chave_acesso   TEXT NOT NULL CHECK (chave_acesso ~ '^[0-9A-Z]{44,50}$'),
  numero         TEXT NOT NULL,
  serie          TEXT,
  data_emissao   DATE NOT NULL,
  competencia    DATE,
  prestador_documento TEXT NOT NULL CHECK (prestador_documento ~ '^([0-9]{11}|[0-9]{14})$'),
  tomador_documento   TEXT CHECK (tomador_documento ~ '^([0-9]{11}|[0-9]{14})$'),
  tomador_nome   TEXT,
  descricao      TEXT,
  valor_servico  NUMERIC(16,2) NOT NULL CHECK (valor_servico >= 0),
  valor_liquido  NUMERIC(16,2) CHECK (valor_liquido >= 0),
  retencoes      JSONB,
  situacao       TEXT NOT NULL DEFAULT 'emitida' CHECK (situacao IN ('emitida', 'cancelada')),
  -- vínculos opcionais e manuais: uma NF nunca cria nem aprova boletim
  cliente_id     UUID,
  contrato_id    UUID,
  boletim_id     UUID,
  origem_importacao_id UUID,
  origem         JSONB,
  criado_por     UUID NOT NULL REFERENCES public.usuario(id),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_por UUID NOT NULL REFERENCES public.usuario(id),
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, chave_acesso),
  FOREIGN KEY (empresa_id, cliente_id)  REFERENCES public.cliente(empresa_id, id),
  FOREIGN KEY (empresa_id, contrato_id) REFERENCES public.contrato(empresa_id, id),
  FOREIGN KEY (empresa_id, boletim_id)  REFERENCES public.boletim_medicao(empresa_id, id),
  FOREIGN KEY (empresa_id, origem_importacao_id) REFERENCES public.importacao(empresa_id, id),
  CONSTRAINT nf_boletim_do_contrato CHECK (boletim_id IS NULL OR contrato_id IS NOT NULL)
);

-- ── 8. Histórico append-only ──────────────────────────────────────────────────
CREATE TABLE public.auditoria_contratual (
  id             BIGSERIAL PRIMARY KEY,
  empresa_id     UUID NOT NULL,
  tabela         TEXT NOT NULL,
  registro_id    UUID NOT NULL,
  operacao       TEXT NOT NULL CHECK (operacao IN ('INSERT', 'UPDATE')),
  usuario_id     UUID,
  antes          JSONB,
  depois         JSONB NOT NULL,
  em             TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX idx_auditoria_registro ON public.auditoria_contratual (tabela, registro_id, em);
CREATE INDEX idx_auditoria_empresa ON public.auditoria_contratual (empresa_id, em DESC);

CREATE OR REPLACE FUNCTION public.bm_auditar_contratual()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  -- a análise completa da importação fica só na própria importação (não é duplicada no histórico)
  v_novo JSONB := to_jsonb(NEW) - 'analise';
  v_antigo JSONB := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) - 'analise' END;
BEGIN
  IF TG_OP = 'UPDATE' AND v_novo - 'atualizado_em' = v_antigo - 'atualizado_em' THEN
    RETURN NEW;  -- nada mudou de fato
  END IF;
  INSERT INTO public.auditoria_contratual (empresa_id, tabela, registro_id, operacao, usuario_id, antes, depois)
  VALUES (
    NEW.empresa_id, TG_TABLE_NAME, NEW.id, TG_OP,
    COALESCE((v_novo->>'atualizado_por')::uuid, (v_novo->>'decidido_por')::uuid, (v_novo->>'criado_por')::uuid, auth.uid()),
    v_antigo, v_novo
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.bm_tocar_atualizado_em()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.atualizado_em := now();
  RETURN NEW;
END;
$$;

-- ── 9. Imutabilidade e coerência ──────────────────────────────────────────────
-- 9a. Nunca apagar (cancelar/arquivar com motivo). TRUNCATE também bloqueado.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['cliente','contrato','local','contrato_item','boletim_medicao','boletim_item',
                           'documento_fiscal','arquivo','importacao']
  LOOP
    EXECUTE format('CREATE TRIGGER trg_%1$s_sem_delete BEFORE DELETE ON public.%1$I FOR EACH ROW EXECUTE FUNCTION public.bm_bloquear_operacao(%2$L)', t, 'RN-050');
    EXECUTE format('CREATE TRIGGER trg_%1$s_sem_truncate BEFORE TRUNCATE ON public.%1$I FOR EACH STATEMENT EXECUTE FUNCTION public.bm_bloquear_operacao(%2$L)', t, 'RN-050');
  END LOOP;
  FOREACH t IN ARRAY ARRAY['cliente','contrato','local','contrato_item','boletim_medicao','boletim_item','documento_fiscal']
  LOOP
    EXECUTE format('CREATE TRIGGER trg_%1$s_atualizado_em BEFORE UPDATE ON public.%1$I FOR EACH ROW EXECUTE FUNCTION public.bm_tocar_atualizado_em()', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['cliente','contrato','local','contrato_item','boletim_medicao','boletim_item','documento_fiscal','importacao']
  LOOP
    EXECUTE format('CREATE TRIGGER trg_%1$s_auditoria AFTER INSERT OR UPDATE ON public.%1$I FOR EACH ROW EXECUTE FUNCTION public.bm_auditar_contratual()', t);
  END LOOP;
END $$;

-- 9b. Histórico append-only (RN-040 estendida)
CREATE TRIGGER trg_auditoria_append_only BEFORE UPDATE OR DELETE ON public.auditoria_contratual
  FOR EACH ROW EXECUTE FUNCTION public.bm_bloquear_operacao('RN-051');
CREATE TRIGGER trg_auditoria_sem_truncate BEFORE TRUNCATE ON public.auditoria_contratual
  FOR EACH STATEMENT EXECUTE FUNCTION public.bm_bloquear_operacao('RN-051');

-- 9c. Arquivo é imutável (o hash identifica o conteúdo original).
CREATE TRIGGER trg_arquivo_imutavel BEFORE UPDATE ON public.arquivo
  FOR EACH ROW EXECUTE FUNCTION public.bm_bloquear_operacao('RN-052');

-- 9d. Importação: decidida uma vez; a análise original nunca muda.
CREATE OR REPLACE FUNCTION public.bm_proteger_importacao()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.status <> 'em_revisao' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Importação já decidida não muda (RN-052)';
  END IF;
  IF NEW.analise IS DISTINCT FROM OLD.analise OR NEW.arquivo_id IS DISTINCT FROM OLD.arquivo_id
     OR NEW.empresa_id IS DISTINCT FROM OLD.empresa_id OR NEW.criado_por IS DISTINCT FROM OLD.criado_por THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'A análise original da importação não muda (RN-052)';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_importacao_protegida BEFORE UPDATE ON public.importacao
  FOR EACH ROW EXECUTE FUNCTION public.bm_proteger_importacao();

-- 9e. Boletim: aprovado só pode ser cancelado (com motivo); cancelado é final.
CREATE OR REPLACE FUNCTION public.bm_proteger_boletim()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.empresa_id IS DISTINCT FROM OLD.empresa_id OR NEW.contrato_id IS DISTINCT FROM OLD.contrato_id THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Boletim não troca de empresa nem de contrato (RN-053)';
  END IF;
  IF OLD.status = 'cancelado' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Boletim cancelado não muda (RN-053)';
  END IF;
  IF OLD.status = 'aprovado' THEN
    IF NEW.status <> 'cancelado'
       OR (to_jsonb(NEW) - ARRAY['status','cancelado_por','cancelado_em','motivo_cancelamento','atualizado_por','atualizado_em'])
          <> (to_jsonb(OLD) - ARRAY['status','cancelado_por','cancelado_em','motivo_cancelamento','atualizado_por','atualizado_em']) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001',
        MESSAGE = 'Boletim aprovado é imutável; só pode ser cancelado com motivo (RN-053)',
        HINT = 'Correções entram em um novo boletim.';
    END IF;
  END IF;
  IF NEW.status = 'aprovado' AND OLD.status = 'rascunho'
     AND NOT EXISTS (SELECT 1 FROM public.boletim_item WHERE boletim_id = NEW.id) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Boletim sem itens não pode ser aprovado (RN-053)';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_boletim_protegido BEFORE UPDATE ON public.boletim_medicao
  FOR EACH ROW EXECUTE FUNCTION public.bm_proteger_boletim();

-- 9f. Item de boletim: só em boletim em rascunho; preço copiado do item do contrato;
--     acumulado não passa do contratado.
CREATE OR REPLACE FUNCTION public.bm_proteger_boletim_item()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_status TEXT;
  v_preco  NUMERIC(20,10);
  v_qtd    NUMERIC(18,6);
BEGIN
  SELECT status INTO v_status FROM public.boletim_medicao WHERE id = NEW.boletim_id FOR SHARE;
  IF v_status <> 'rascunho' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = format('Item de boletim %s não muda (RN-053)', v_status);
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.boletim_id <> OLD.boletim_id OR NEW.contrato_item_id <> OLD.contrato_item_id OR NEW.empresa_id <> OLD.empresa_id) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Item de boletim não troca de boletim nem de item (RN-053)';
  END IF;
  SELECT preco_unitario, quantidade_contratada INTO v_preco, v_qtd
  FROM public.contrato_item WHERE id = NEW.contrato_item_id;
  NEW.preco_unitario := v_preco;   -- nunca o valor enviado pelo cliente
  IF NEW.qtd_acumulada_anterior + NEW.qtd_periodo > v_qtd THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = format('Acumulado (%s) passa da quantidade contratada (%s) (RN-054)', NEW.qtd_acumulada_anterior + NEW.qtd_periodo, v_qtd);
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_boletim_item_protegido BEFORE INSERT OR UPDATE ON public.boletim_item
  FOR EACH ROW EXECUTE FUNCTION public.bm_proteger_boletim_item();

-- 9g. Item de contrato com medição aprovada: preço, quantidade e unidade congelados.
CREATE OR REPLACE FUNCTION public.bm_proteger_contrato_item()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.empresa_id IS DISTINCT FROM OLD.empresa_id OR NEW.contrato_id IS DISTINCT FROM OLD.contrato_id THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Item não troca de empresa nem de contrato (RN-055)';
  END IF;
  IF (NEW.preco_unitario, NEW.quantidade_contratada, NEW.unidade, NEW.local_id)
     IS DISTINCT FROM (OLD.preco_unitario, OLD.quantidade_contratada, OLD.unidade, OLD.local_id)
     AND EXISTS (
       SELECT 1 FROM public.boletim_item bi JOIN public.boletim_medicao b ON b.id = bi.boletim_id
       WHERE bi.contrato_item_id = OLD.id AND b.status = 'aprovado'
     ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = 'Item com medição aprovada: preço, quantidade, unidade e local não mudam (RN-055)',
      HINT = 'Registre um aditivo como novo item.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_contrato_item_protegido BEFORE UPDATE ON public.contrato_item
  FOR EACH ROW EXECUTE FUNCTION public.bm_proteger_contrato_item();

-- 9h. Contrato e cliente não trocam de empresa; contrato não troca de obra.
CREATE OR REPLACE FUNCTION public.bm_proteger_dono()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.empresa_id IS DISTINCT FROM OLD.empresa_id
     OR (TG_TABLE_NAME IN ('contrato', 'local') AND (to_jsonb(NEW)->>'obra_id') IS DISTINCT FROM (to_jsonb(OLD)->>'obra_id')) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = format('%s não troca de empresa nem de obra (RN-055)', TG_TABLE_NAME);
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_cliente_dono BEFORE UPDATE ON public.cliente FOR EACH ROW EXECUTE FUNCTION public.bm_proteger_dono();
CREATE TRIGGER trg_contrato_dono BEFORE UPDATE ON public.contrato FOR EACH ROW EXECUTE FUNCTION public.bm_proteger_dono();
CREATE TRIGGER trg_local_dono BEFORE UPDATE ON public.local FOR EACH ROW EXECUTE FUNCTION public.bm_proteger_dono();

-- 9i. NF: chave, número, emissão, partes e valores não mudam depois de registrados.
CREATE OR REPLACE FUNCTION public.bm_proteger_documento_fiscal()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (to_jsonb(NEW) - ARRAY['situacao','cliente_id','contrato_id','boletim_id','atualizado_por','atualizado_em'])
     <> (to_jsonb(OLD) - ARRAY['situacao','cliente_id','contrato_id','boletim_id','atualizado_por','atualizado_em']) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = 'Dados fiscais registrados não mudam; só situação e vínculos (RN-056)';
  END IF;
  IF OLD.situacao = 'cancelada' AND NEW.situacao <> 'cancelada' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'NF cancelada não volta a emitida (RN-056)';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_documento_fiscal_protegido BEFORE UPDATE ON public.documento_fiscal
  FOR EACH ROW EXECUTE FUNCTION public.bm_proteger_documento_fiscal();

REVOKE EXECUTE ON FUNCTION public.bm_auditar_contratual(), public.bm_tocar_atualizado_em(), public.bm_proteger_importacao(),
  public.bm_proteger_boletim(), public.bm_proteger_boletim_item(), public.bm_proteger_contrato_item(),
  public.bm_proteger_dono(), public.bm_proteger_documento_fiscal()
  FROM PUBLIC, anon, authenticated;

-- ── 10. RLS e privilégios ─────────────────────────────────────────────────────
-- A API (service_role) é a autoridade. Acesso direto: só leitura, só GESTOR e
-- FINANCEIRO, só da própria empresa. ENGENHEIRO/COMPRAS/FUNCIONARIO não leem
-- valores contratuais (decisão D3 pendente).
CREATE OR REPLACE FUNCTION public.bm_le_contratual(p_empresa_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_empresa_id = get_minha_empresa() AND get_meu_perfil() IN ('GESTOR', 'FINANCEIRO')
$$;
REVOKE EXECUTE ON FUNCTION public.bm_le_contratual(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bm_le_contratual(UUID) TO authenticated;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['arquivo','importacao','cliente','contrato','contrato_composicao','local','contrato_item',
                           'boletim_medicao','boletim_item','documento_fiscal','auditoria_contratual']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('CREATE POLICY "%1$s: leitura gestor financeiro" ON public.%1$I FOR SELECT TO authenticated USING (bm_le_contratual(empresa_id))', t);
  END LOOP;
END $$;
-- A análise guardada inclui valores e nomes do documento: só a API lê.
REVOKE SELECT ON public.importacao FROM authenticated;
GRANT SELECT (id, empresa_id, arquivo_id, tipo_documento, status, pronto_para_aprovar, criado_por, criado_em, decidido_por, decidido_em)
  ON public.importacao TO authenticated;
REVOKE USAGE, SELECT ON SEQUENCE public.auditoria_contratual_id_seq FROM anon, authenticated;

-- ── 11. Registro de importação para revisão (arquivo + análise, atômico) ──────
-- Só cria o registro EM REVISÃO: nenhum dado entra em cliente/contrato/boletim/NF.
-- Arquivo e importação na mesma transação (apagar é proibido; um arquivo órfão
-- ficaria para sempre). Só a API (service_role) executa.
CREATE OR REPLACE FUNCTION public.bm_registrar_importacao(
  p_empresa_id UUID, p_usuario_id UUID, p_nome TEXT, p_formato TEXT, p_tamanho INTEGER, p_sha256 TEXT,
  p_tipo_documento TEXT, p_analise JSONB, p_versao_analisador TEXT, p_pronto_para_aprovar BOOLEAN)
RETURNS UUID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_arquivo UUID;
  v_importacao UUID;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.usuario WHERE id = p_usuario_id AND empresa_id = p_empresa_id AND ativo) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Usuário não pertence à empresa';
  END IF;
  INSERT INTO public.arquivo (empresa_id, nome_original, formato, tamanho, sha256, enviado_por)
  VALUES (p_empresa_id, p_nome, p_formato, p_tamanho, p_sha256, p_usuario_id)
  RETURNING id INTO v_arquivo;
  INSERT INTO public.importacao (empresa_id, arquivo_id, tipo_documento, analise, versao_analisador, pronto_para_aprovar, criado_por)
  VALUES (p_empresa_id, v_arquivo, p_tipo_documento, p_analise, p_versao_analisador, p_pronto_para_aprovar, p_usuario_id)
  RETURNING id INTO v_importacao;
  RETURN v_importacao;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.bm_registrar_importacao(UUID, UUID, TEXT, TEXT, INTEGER, TEXT, TEXT, JSONB, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bm_registrar_importacao(UUID, UUID, TEXT, TEXT, INTEGER, TEXT, TEXT, JSONB, TEXT, BOOLEAN) TO service_role;

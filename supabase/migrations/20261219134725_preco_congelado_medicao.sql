-- RN-075. A relação separada mantém a cobrança fora de medicao.* e preserva
-- as medições antigas, inclusive as pagas e as encerradas, sem UPDATE.
alter table public.medicao alter column quantidade type numeric(18,6);
create table public.medicao_preco (
  medicao_id uuid primary key references public.medicao(id) deferrable initially deferred,
  pagamento numeric(20,10),
  cobranca numeric(20,10),
  origem_pagamento text not null,
  origem_cobranca text not null
);
alter table public.medicao_preco enable row level security;
revoke all on public.medicao_preco from public,anon,authenticated,service_role;
grant select on public.medicao_preco to service_role;
create trigger proteger_preco_medicao before update or delete on public.medicao_preco
for each row execute function public.bm_proteger_preco();
create trigger proteger_limpeza_preco before truncate on public.medicao_preco
for each statement execute function public.bm_proteger_preco();

-- A origem é independente para cada preço. A reconstrução não reescreve totais.
create function public.bm_preco_anterior(q numeric, total numeric, atual numeric,
  out preco numeric, out origem text) language sql immutable set search_path='' as $$
  select case when total is null or q<=0 then null
              when round(q*atual,2)=total then atual
              when abs(round(total/q,10))<10000000000 then round(total/q,10) end,
         case when total is null then 'ausente'
              when q<=0 then 'nao_reconstruivel'
              when round(q*atual,2)=total then 'confere_com_servico'
              when abs(round(total/q,10))<10000000000 then 'reconstruido_do_valor'
              else 'nao_reconstruivel' end
$$;
revoke execute on function public.bm_preco_anterior(numeric,numeric,numeric) from public,anon,authenticated;
insert into public.medicao_preco
select m.id,p.preco,c.preco,p.origem,c.origem
from public.medicao m join public.servico s on s.id=m.servico_id
cross join lateral public.bm_preco_anterior(m.quantidade,m.valor_calculado,s.valor_pagamento) p
cross join lateral public.bm_preco_anterior(m.quantidade,m.valor_cobranca_calculado,s.valor_cobranca) c;

create function public.bm_congelar_medicao() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  s public.servico;
  p public.medicao_preco;
begin
  if new.substitui_id is not null then
    select * into strict p from public.medicao_preco where medicao_id=new.substitui_id;
    if p.pagamento is null or p.origem_cobranca='nao_reconstruivel' then
      raise exception 'BM_PRECO_INDISPONIVEL';
    end if;
    new.valor_calculado := round(new.quantidade*p.pagamento,2);
    new.valor_cobranca_calculado := round(new.quantidade*p.cobranca,2);
  else
    select * into s from public.servico where id=new.servico_id and obra_id=new.obra_id for share;
    if not found then raise exception 'BM_SERVICO_INVALIDO'; end if;
    if new.valor_calculado is null then
      if not s.ativo then raise exception 'BM_SERVICO_INVALIDO'; end if;
      p.pagamento := s.valor_pagamento;
      p.cobranca := s.valor_cobranca;
      p.origem_pagamento := 'registro';
      p.origem_cobranca := case when p.cobranca is null then 'ausente' else 'registro' end;
      new.valor_calculado := round(new.quantidade*p.pagamento,2);
      new.valor_cobranca_calculado := round(new.quantidade*p.cobranca,2);
    else
      -- Importações históricas com totais explícitos seguem a mesma conferência.
      select * into p.pagamento,p.origem_pagamento from public.bm_preco_anterior(new.quantidade,new.valor_calculado,s.valor_pagamento);
      select * into p.cobranca,p.origem_cobranca from public.bm_preco_anterior(new.quantidade,new.valor_cobranca_calculado,s.valor_cobranca);
    end if;
  end if;
  insert into public.medicao_preco values(new.id,p.pagamento,p.cobranca,p.origem_pagamento,p.origem_cobranca);
  return new;
end $$;
revoke execute on function public.bm_congelar_medicao() from public,anon,authenticated;
create trigger zz_congelar_medicao before insert on public.medicao
for each row execute function public.bm_congelar_medicao();

CREATE OR REPLACE FUNCTION public.bm_corrigir_medicao(
  p_medicao_id UUID, p_obra_id UUID, p_quantidade NUMERIC, p_motivo TEXT, p_usuario UUID)
RETURNS public.medicao
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_orig public.medicao;
  v_nova public.medicao;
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
  IF p_quantidade IS NULL OR p_quantidade <= 0 OR p_quantidade <> round(p_quantidade,6) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BM_QUANTIDADE_INVALIDA: a quantidade deve ser maior que zero';
  END IF;
  IF p_quantidade = v_orig.quantidade THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BM_QUANTIDADE_INVALIDA: a quantidade corrigida é igual à original';
  END IF;

  -- O gatilho calcula os totais com o preço da versão anterior.
  -- A original é preservada; só o status muda. Se ela estava num pagamento
  -- PENDENTE, o gatilho trg_medicao_inativa_solta a retira dele.
  UPDATE public.medicao SET status = 'corrigida' WHERE id = v_orig.id;

  INSERT INTO public.medicao (obra_id, funcionario_id, servico_id, data, quantidade,
                              valor_calculado, valor_cobranca_calculado, medido_por,
                              status, observacao, substitui_id)
  VALUES (v_orig.obra_id, v_orig.funcionario_id, v_orig.servico_id, v_orig.data, p_quantidade,
          NULL, NULL, p_usuario, 'pendente_aprovacao', v_orig.observacao, v_orig.id)
  RETURNING * INTO v_nova;

  -- Histórico append-only (RN-040) nas duas versões.
  INSERT INTO public.medicao_historico (medicao_id, alterado_por, campo_alterado, valor_anterior, valor_novo, motivo)
  VALUES
    (v_orig.id, p_usuario, 'status',          v_orig.status,                 'corrigida',                p_motivo),
    (v_orig.id, p_usuario, 'quantidade',      v_orig.quantidade::text,       p_quantidade::text,         p_motivo),
    (v_orig.id, p_usuario, 'valor_calculado', v_orig.valor_calculado::text,  v_nova.valor_calculado::text,              p_motivo),
    (v_orig.id, p_usuario, 'substituida_por', v_orig.id::text,               v_nova.id::text,            p_motivo),
    (v_nova.id, p_usuario, 'substitui_id',    v_orig.id::text,               v_nova.id::text,            p_motivo),
    (v_nova.id, p_usuario, 'status',          '',                            'pendente_aprovacao',       p_motivo);

  RETURN v_nova;
END;
$$;

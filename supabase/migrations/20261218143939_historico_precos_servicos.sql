-- Preserva o valor atual sem inferir preços anteriores à migração.
alter table public.servico
  alter column valor_pagamento type numeric(20,10),
  alter column valor_cobranca type numeric(20,10);

create table public.servico_preco_historico (
  id bigint generated always as identity primary key,
  servico_id uuid not null references public.servico(id),
  obra_id uuid not null references public.obra(id),
  valor_pagamento numeric(20,10) not null,
  valor_cobranca numeric(20,10),
  vigente_desde timestamptz not null default clock_timestamp(),
  motivo text not null check (length(btrim(motivo)) between 1 and 240),
  autor uuid references public.usuario(id)
);
create index servico_preco_linha_tempo on public.servico_preco_historico(obra_id,servico_id,id desc);
alter table public.servico_preco_historico enable row level security;
revoke all on public.servico_preco_historico from public,anon,authenticated,service_role;
grant select on public.servico_preco_historico to service_role;

insert into public.servico_preco_historico(servico_id,obra_id,valor_pagamento,valor_cobranca,motivo)
select id,obra_id,valor_pagamento,valor_cobranca,'Preço vigente na migração. Histórico anterior não registrado.'
from public.servico;

create function public.bm_proteger_preco() returns trigger language plpgsql set search_path='' as $$
begin
  raise exception 'HISTORICO_IMUTAVEL';
end $$;
create trigger proteger_preco before update or delete on public.servico_preco_historico
for each row execute function public.bm_proteger_preco();

-- Somente o gatilho escreve no histórico. O contexto dura a transação da RPC.
create function public.bm_registrar_preco() returns trigger language plpgsql security definer set search_path='' as $$
declare
  autor_id uuid := nullif(current_setting('bm.autor_preco',true),'')::uuid;
  justificativa text := nullif(btrim(current_setting('bm.motivo_preco',true)),'');
begin
  if tg_op='UPDATE' then
    if new.valor_pagamento is not distinct from old.valor_pagamento
      and new.valor_cobranca is not distinct from old.valor_cobranca then return new; end if;
    if autor_id is null or justificativa is null then raise exception 'PRECO_EXIGE_MOTIVO'; end if;
  else
    justificativa := 'Cadastro inicial';
  end if;
  if autor_id is not null and not exists(
    select from public.usuario u join public.obra o on o.empresa_id=u.empresa_id
    where u.id=autor_id and u.ativo and u.perfil='GESTOR' and o.id=new.obra_id
  ) then raise exception 'AUTOR_INVALIDO'; end if;
  insert into public.servico_preco_historico(servico_id,obra_id,valor_pagamento,valor_cobranca,motivo,autor)
  values(new.id,new.obra_id,new.valor_pagamento,new.valor_cobranca,justificativa,autor_id);
  return new;
end $$;
create trigger registrar_preco after insert or update of valor_pagamento,valor_cobranca on public.servico
for each row execute function public.bm_registrar_preco();
revoke execute on function public.bm_proteger_preco(),public.bm_registrar_preco() from public,anon,authenticated;

create function public.bm_salvar_servico(p_empresa uuid,p_obra uuid,p_autor uuid,p_id uuid,p_dados jsonb)
returns public.servico language plpgsql security invoker set search_path='' as $$
declare r public.servico;
begin
  if not exists(select from public.obra o join public.usuario u on u.empresa_id=o.empresa_id
    where o.id=p_obra and o.empresa_id=p_empresa and u.id=p_autor and u.ativo and u.perfil='GESTOR')
    then raise exception 'AUTOR_INVALIDO' using errcode='42501'; end if;
  perform set_config('bm.autor_preco',p_autor::text,true);
  perform set_config('bm.motivo_preco',coalesce(p_dados->>'motivo',''),true);
  if p_id is null then
    insert into public.servico(obra_id,nome,unidade_medida,tipo_cobranca,valor_pagamento,valor_cobranca)
    values(p_obra,p_dados->>'nome',p_dados->>'unidade_medida',p_dados->>'tipo_cobranca',
      (p_dados->>'valor_pagamento')::numeric,(p_dados->>'valor_cobranca')::numeric) returning * into r;
  else
    update public.servico set nome=coalesce(p_dados->>'nome',nome),
      unidade_medida=coalesce(p_dados->>'unidade_medida',unidade_medida),
      tipo_cobranca=coalesce(p_dados->>'tipo_cobranca',tipo_cobranca),
      valor_pagamento=coalesce((p_dados->>'valor_pagamento')::numeric,valor_pagamento),
      valor_cobranca=coalesce((p_dados->>'valor_cobranca')::numeric,valor_cobranca)
    where id=p_id and obra_id=p_obra returning * into r;
    if not found then raise exception 'SERVICO_INEXISTENTE'; end if;
  end if;
  return r;
end $$;
revoke execute on function public.bm_salvar_servico(uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.bm_salvar_servico(uuid,uuid,uuid,uuid,jsonb) to service_role;

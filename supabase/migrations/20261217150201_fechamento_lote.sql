create table public.folha_lote (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresa,
  autor uuid not null references public.usuario,
  chave uuid not null,
  inicio date not null,
  banco_ispb text check (banco_ispb ~ '^[0-9]{8}$'),
  previa jsonb not null,
  criado_em timestamptz not null default now(),
  unique(empresa_id,chave)
);
create table public.folha_item (
  lote_id uuid not null references public.folha_lote,
  pagamento_id uuid primary key references public.pagamento
);
create index folha_item_lote on public.folha_item(lote_id);
alter table public.folha_lote enable row level security;
alter table public.folha_item enable row level security;
revoke all on public.folha_lote, public.folha_item from public,anon,authenticated,service_role;
grant select,insert on public.folha_lote, public.folha_item to service_role;

create function public.bm_fechar_folha(p_empresa uuid,p_autor uuid,p_chave uuid,p_inicio date,p_banco text,p_previa jsonb)
returns uuid language plpgsql security invoker set search_path = public,pg_temp as $$
declare
  lote public.folha_lote;
  pessoa jsonb;
  obra_item jsonb;
  pag public.pagamento;
  versao text;
begin
  if not exists (select from public.usuario where id=p_autor and empresa_id=p_empresa
    and ativo and perfil in ('GESTOR','FINANCEIRO')) then
    raise insufficient_privilege;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_empresa::text, 17));
  select * into lote from public.folha_lote where empresa_id=p_empresa and chave=p_chave;
  if found then
    if (lote.inicio,lote.autor,lote.banco_ispb,lote.previa) is distinct from (p_inicio,p_autor,p_banco,p_previa)
      then raise exception 'CHAVE_REUTILIZADA'; end if;
    return lote.id;
  end if;
  if extract(day from p_inicio) <> 1 or p_previa is distinct from public.bm_previa_folha_mensal(p_empresa,p_inicio)
    or jsonb_array_length(p_previa->'funcionarios')=0 then raise exception 'REVISAR_FOLHA'; end if;
  insert into public.folha_lote(empresa_id,autor,chave,inicio,banco_ispb,previa)
    values(p_empresa,p_autor,p_chave,p_inicio,p_banco,p_previa) returning * into lote;
  for pessoa in select value from jsonb_array_elements(p_previa->'funcionarios') loop
    for obra_item in select value from jsonb_array_elements(pessoa->'obras') loop
      pag := public.bm_criar_pagamento((obra_item->>'obra_id')::uuid,(pessoa->>'funcionario_id')::uuid,
        p_inicio,(p_inicio + interval '1 month - 1 day')::date);
      select md5(string_agg(m.id::text || ':' || m.valor_calculado::text, ',' order by m.id))
        into versao from public.pagamento_medicao pm join public.medicao m on m.id=pm.medicao_id
        where pm.pagamento_id=pag.id;
      if versao is distinct from obra_item->>'versao' or pag.valor_total <= 0
        or pag.valor_total <> (obra_item->>'bruto')::numeric then raise exception 'REVISAR_FOLHA'; end if;
      insert into public.folha_item values(lote.id,pag.id);
    end loop;
  end loop;
  return lote.id;
end;
$$;
revoke all on function public.bm_fechar_folha(uuid,uuid,uuid,date,text,jsonb) from public,anon,authenticated;
grant execute on function public.bm_fechar_folha(uuid,uuid,uuid,date,text,jsonb) to service_role;

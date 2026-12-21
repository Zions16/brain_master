-- RN-012. O mês de referência é o do primeiro dia do período.
create function public.bm_fim_folha(inicio date,tipo text) returns date
language sql immutable strict set search_path='' as $$
 select case
   when tipo='semanal' and extract(isodow from inicio)=1 then inicio+6
   when tipo='quinzenal' and extract(day from inicio)=1 then inicio+14
   when (tipo='quinzenal' and extract(day from inicio)=16)
     or (tipo='mensal' and extract(day from inicio)=1)
   then (date_trunc('month',inicio::timestamp)+interval '1 month - 1 day')::date
 end
$$;
alter table public.folha_lote add column periodicidade text not null default 'mensal';
alter table public.folha_lote add column fim date generated always as (public.bm_fim_folha(inicio,periodicidade)) stored not null;

create or replace function public.bm_previa_folha_periodo(p_empresa uuid, p_inicio date,p_tipo text)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with por_obra as (
    select f.id funcionario, f.nome, o.id obra, o.nome obra_nome,
           count(*) quantidade, sum(m.valor_calculado) bruto,
           md5(string_agg(m.id::text || ':' || m.valor_calculado::text, ',' order by m.id)) versao
    from public.medicao m
    join public.obra o on o.id = m.obra_id and o.empresa_id = p_empresa
    join public.funcionario f on f.id = m.funcionario_id and f.empresa_id = p_empresa
    where m.status = 'ativa'
      and m.data between p_inicio and public.bm_fim_folha(p_inicio,p_tipo)
      and (o.periodicidade is null or o.periodicidade=p_tipo)
      and not exists (select from public.pagamento_medicao pm where pm.medicao_id = m.id and pm.vigente)
      and not exists (select from public.medicao s where s.substitui_id = m.id)
    group by f.id, f.nome, o.id, o.nome
  ), pessoas as (
    select funcionario, nome, sum(bruto) bruto,
      jsonb_agg(jsonb_build_object('obra_id', obra, 'nome', obra_nome,
        'medicoes', quantidade, 'bruto', bruto::text, 'versao', versao) order by obra) obras
    from por_obra group by funcionario, nome
  )
  select jsonb_build_object('total_bruto', coalesce(sum(bruto), 0.00)::text,
    'funcionarios', coalesce(jsonb_agg(jsonb_build_object('funcionario_id', funcionario,
      'nome', nome, 'bruto', bruto::text, 'obras', obras) order by nome, funcionario), '[]'::jsonb))
  from pessoas;
$$;
revoke all on function public.bm_previa_folha_periodo(uuid,date,text) from public, anon, authenticated;
grant execute on function public.bm_previa_folha_periodo(uuid,date,text) to service_role;

create or replace function public.bm_previa_folha_mensal(p_empresa uuid,p_inicio date)
returns jsonb language sql stable security invoker set search_path='' as $$
 select public.bm_previa_folha_periodo(p_empresa,p_inicio,'mensal')
$$;

create function public.bm_fechar_folha_periodo(p_empresa uuid,p_autor uuid,p_chave uuid,p_inicio date,p_banco text,p_previa jsonb,p_tipo text)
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
    if (lote.inicio,lote.periodicidade,lote.autor,lote.banco_ispb,lote.previa) is distinct from (p_inicio,p_tipo,p_autor,p_banco,p_previa)
      then raise exception 'CHAVE_REUTILIZADA'; end if;
    return lote.id;
  end if;
  if public.bm_fim_folha(p_inicio,p_tipo) is null or p_previa is distinct from public.bm_previa_folha_periodo(p_empresa,p_inicio,p_tipo)
    or jsonb_array_length(p_previa->'funcionarios')=0 then raise exception 'REVISAR_FOLHA'; end if;
  insert into public.folha_lote(empresa_id,autor,chave,inicio,periodicidade,banco_ispb,previa)
    values(p_empresa,p_autor,p_chave,p_inicio,p_tipo,p_banco,p_previa) returning * into lote;
  for pessoa in select value from jsonb_array_elements(p_previa->'funcionarios') loop
    for obra_item in select value from jsonb_array_elements(pessoa->'obras') loop
      pag := public.bm_criar_pagamento((obra_item->>'obra_id')::uuid,(pessoa->>'funcionario_id')::uuid,
        p_inicio,lote.fim);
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
revoke all on function public.bm_fechar_folha_periodo(uuid,uuid,uuid,date,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.bm_fechar_folha_periodo(uuid,uuid,uuid,date,text,jsonb,text) to service_role;

create or replace function public.bm_fechar_folha(p_empresa uuid,p_autor uuid,p_chave uuid,p_inicio date,p_banco text,p_previa jsonb)
returns uuid language sql security invoker set search_path='' as $$
 select public.bm_fechar_folha_periodo(p_empresa,p_autor,p_chave,p_inicio,p_banco,p_previa,'mensal')
$$;

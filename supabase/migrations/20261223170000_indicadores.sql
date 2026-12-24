-- RN-061/062. Toda a base é limitada à empresa da sessão na API.
create function public.bm_indicadores(p_empresa uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 with obras as (
   select id,nome from public.obra where empresa_id=p_empresa
 ), pessoas as (
   select id,nome,funcao from public.funcionario where empresa_id=p_empresa
 ), pagamentos as (
   select distinct on (p.obra_id,p.funcionario_id,p.periodo_inicio,p.periodo_fim)
     p.obra_id,p.funcionario_id,p.periodo_inicio,p.periodo_fim,p.status,p.data_pagamento,
     (p.valor_total*100)::bigint::text centavos
   from public.pagamento p join obras o on o.id=p.obra_id join pessoas f on f.id=p.funcionario_id
   where p.status in ('pendente','realizado')
   order by p.obra_id,p.funcionario_id,p.periodo_inicio,p.periodo_fim,
     (p.status='realizado') desc,p.data_pagamento nulls last,p.created_at,p.id
 ), producao as (
   select m.obra_id,m.funcionario_id,m.data,
    coalesce(p.status,'aberto') situacao,
    sum(m.valor_calculado*100)::bigint::text custo,
    sum(coalesce(m.valor_cobranca_calculado,0)*100)::bigint::text receita
   from public.medicao m join obras o on o.id=m.obra_id join pessoas f on f.id=m.funcionario_id
   left join lateral (
     select p.status from pagamentos p where p.obra_id=m.obra_id and p.funcionario_id=m.funcionario_id
      and m.data between p.periodo_inicio and p.periodo_fim order by (p.status='realizado') desc limit 1
   ) p on true
   where m.status='ativa' and not exists(select from public.medicao s where s.substitui_id=m.id)
   group by m.obra_id,m.funcionario_id,m.data,p.status
 )
 select public.bm_caixa(p_empresa)||jsonb_build_object(
 'obras',coalesce((select jsonb_agg(o order by nome,id) from obras o),'[]'::jsonb),
 'pessoas',coalesce((select jsonb_agg(f order by nome,id) from pessoas f),'[]'::jsonb),
 'pagamentos',coalesce((select jsonb_agg(p) from pagamentos p),'[]'::jsonb),
 'producao',coalesce((select jsonb_agg(m) from producao m),'[]'::jsonb))
$$;
revoke all on function public.bm_indicadores(uuid) from public,anon,authenticated;
grant execute on function public.bm_indicadores(uuid) to service_role;

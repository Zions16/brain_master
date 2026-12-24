-- Agrega antes de transportar os dados, sem cruzar pagamentos com medições.
create function public.bm_resumo_obras(p_empresa uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 with obras as (
   select * from public.obra where empresa_id=p_empresa
 ), pagamentos as (
   select p.obra_id,sum(valor_total) filter(where p.status='realizado') pago,
     sum(valor_total) filter(where p.status='pendente') pendente
   from public.pagamento p join obras o on p.obra_id=o.id group by p.obra_id
 ), medicoes as (
   select m.obra_id,count(*) quantidade,count(distinct m.funcionario_id) pessoas,
     sum(valor_calculado) custo,sum(valor_cobranca_calculado) cobranca
   from public.medicao m join obras o on m.obra_id=o.id where m.status='ativa' group by m.obra_id
 )
 select coalesce(jsonb_agg(to_jsonb(o)||jsonb_build_object(
   'total_pago',round(coalesce(p.pago,0),2),
   'total_pendente',round(coalesce(p.pendente,0),2),
   'total_medicoes',coalesce(m.quantidade,0),
   'total_funcionarios',coalesce(m.pessoas,0),
   'total_custo_producao',round(coalesce(m.custo,0),2),
   'total_cobranca_producao',round(coalesce(m.cobranca,0),2),
   'progresso_pct',case when o.data_prev_fim>o.data_inicio then
     least(100,greatest(0,round(100.0*((now() at time zone 'America/Recife')::date-o.data_inicio)/(o.data_prev_fim-o.data_inicio)))) end
 ) order by o.created_at desc,o.id),'[]'::jsonb)
 from obras o left join pagamentos p on p.obra_id=o.id left join medicoes m on m.obra_id=o.id
$$;
revoke all on function public.bm_resumo_obras(uuid) from public,anon,authenticated;
grant execute on function public.bm_resumo_obras(uuid) to service_role;

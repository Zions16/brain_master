create function public.bm_previsto_realizado(p_empresa uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 with contratos as (
   select c.id,c.obra_id,c.numero,c.data_inicio,c.data_fim
   from public.contrato c join public.obra o on o.id=c.obra_id and o.empresa_id=p_empresa
   where c.empresa_id=p_empresa and c.status in ('vigente','encerrado')
 ), previsto as (
   select i.contrato_id, sum(i.valor_contratado*100)::numeric(30,0)::text centavos
   from public.contrato_item i join contratos c on c.id=i.contrato_id
   where i.empresa_id=p_empresa group by i.contrato_id
 ), realizado as (
   select b.contrato_id, coalesce(b.data_medicao,b.periodo_fim,(b.aprovado_em at time zone 'America/Recife')::date) dia,
      sum(i.valor_periodo*100)::numeric(30,0)::text centavos
   from public.boletim_medicao b join contratos c on c.id=b.contrato_id
   join public.boletim_item i on i.empresa_id=p_empresa and i.boletim_id=b.id and i.contrato_id=b.contrato_id
   where b.empresa_id=p_empresa and b.status='aprovado' group by b.contrato_id,2
 )
 select coalesce(jsonb_agg(to_jsonb(c)||jsonb_build_object('previsto',p.centavos,
   'realizado',coalesce((select jsonb_agg(jsonb_build_object('dia',r.dia,'centavos',r.centavos) order by r.dia)
     from realizado r where r.contrato_id=c.id),'[]'::jsonb)) order by c.numero,c.id),'[]'::jsonb)
 from contratos c left join previsto p on p.contrato_id=c.id
$$;
revoke all on function public.bm_previsto_realizado(uuid) from public,anon,authenticated;
grant execute on function public.bm_previsto_realizado(uuid) to service_role;

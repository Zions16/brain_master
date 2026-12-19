-- O mês das medições é o da execução. Para pagamentos, usa-se o fim do período.
create function public.bm_producao_pessoal(p_funcionario uuid,p_empresa uuid,p_inicio date)
returns jsonb language sql stable security invoker set search_path='' as $$
with obras as (
  select id,nome from public.obra where empresa_id=p_empresa
  and exists(select 1 from public.funcionario f where f.id=p_funcionario and f.empresa_id=p_empresa and f.ativo)
), itens as (
  select m.id,m.data,m.status,m.quantidade::text quantidade,m.valor_calculado::text valor,
         o.nome obra,s.nome servico,s.unidade_medida unidade
  from public.medicao m join obras o on o.id=m.obra_id
  join public.servico s on s.id=m.servico_id and s.obra_id=m.obra_id
  where m.funcionario_id=p_funcionario and m.data>=p_inicio and m.data<p_inicio+interval '1 month'
), pagamentos as (
  select p.id,p.periodo_inicio,p.periodo_fim,p.status,p.data_pagamento,o.nome obra,p.valor_total::text valor
  from public.pagamento p join obras o on o.id=p.obra_id
  where p.funcionario_id=p_funcionario and p.periodo_fim>=p_inicio and p.periodo_fim<p_inicio+interval '1 month'
)
select jsonb_build_object(
  'aprovado',coalesce(sum(valor::numeric) filter(where status='ativa'),0)::numeric(22,2)::text,
  'pendente',coalesce(sum(valor::numeric) filter(where status='pendente_aprovacao'),0)::numeric(22,2)::text,
  'medicoes',coalesce(jsonb_agg(i order by i.data desc,i.id),'[]'),
  'pagamentos',coalesce((select jsonb_agg(p order by periodo_fim desc,id) from pagamentos p),'[]')
) from itens i
$$;
revoke execute on function public.bm_producao_pessoal(uuid,uuid,date) from public,anon,authenticated;
grant execute on function public.bm_producao_pessoal(uuid,uuid,date) to service_role;

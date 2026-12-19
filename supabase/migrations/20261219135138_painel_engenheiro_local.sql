-- RN-031. Escopo derivado do vínculo, sem valores de cobrança nem contratos.
create function public.bm_painel_engenheiro(p_usuario uuid,p_empresa uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
with calendario as (
  select (now() at time zone 'America/Recife')::date hoje
), obras as (
  select o.id,o.nome,o.status,o.avanco_fisico
  from public.obra o join public.obra_usuario ou on ou.obra_id=o.id
  join public.usuario u on u.id=ou.usuario_id and u.empresa_id=o.empresa_id
  where u.id=p_usuario and u.perfil='ENGENHEIRO' and o.empresa_id=p_empresa and o.status<>'encerrada'
), equipe as (
  select distinct a.obra_id,a.funcionario_id from public.funcionario_obra a
  join obras o on o.id=a.obra_id join public.funcionario f on f.id=a.funcionario_id
  cross join calendario c where f.ativo and a.empresa_id=p_empresa
  and a.inicio<=c.hoje and (a.fim is null or a.fim>=c.hoje)
), producao as (
  select m.id,m.obra_id,m.status,m.data,m.valor_calculado,m.quantidade,
    f.nome funcionario,s.nome servico,s.unidade_medida unidade,o.nome obra,m.created_at criado_em
  from public.medicao m join obras o on o.id=m.obra_id
  join public.funcionario f on f.id=m.funcionario_id
  join public.servico s on s.id=m.servico_id cross join calendario c
  where m.status='pendente_aprovacao' or (m.status='ativa' and m.data>=date_trunc('week',c.hoje)::date-35 and m.data<=c.hoje)
), resumo as (
  select o.*,(select count(*) from equipe e where e.obra_id=o.id) equipe,
    (select count(*) from producao m where m.obra_id=o.id and m.status='pendente_aprovacao') pendentes
  from obras o
), decisoes as (
  select o.nome obra,f.nome funcionario,h.valor_novo situacao,h.motivo,h.data_alteracao
  from public.medicao_historico h join public.medicao m on m.id=h.medicao_id
  join obras o on o.id=m.obra_id join public.funcionario f on f.id=m.funcionario_id
  where m.medido_por=p_usuario and h.campo_alterado='status' and h.valor_anterior='pendente_aprovacao'
  and h.valor_novo in ('ativa','cancelada') order by h.data_alteracao desc limit 6
), semanas as (
  select inicio,coalesce(sum(m.valor_calculado),0)::numeric(22,2)::text total
  from (select date_trunc('week',hoje)::date-7*i inicio from calendario,generate_series(0,5) i) s
  left join producao m on m.status='ativa' and m.data between inicio and inicio+6 group by inicio
)
select jsonb_build_object(
  'obras',coalesce((select jsonb_agg(r order by r.nome) from resumo r),'[]'),
  'equipe',(select count(distinct funcionario_id) from equipe),
  'hoje',(select count(*) from producao where data=c.hoje),
  'pendentes',(select count(*) from producao where status='pendente_aprovacao'),
  'recentes',coalesce((select jsonb_agg(x order by x.criado_em desc) from
    (select * from producao where data=c.hoje or status='pendente_aprovacao' order by criado_em desc limit 12) x),'[]'),
  'semanas',(select jsonb_agg(s order by inicio desc) from semanas s),
  'decisoes',coalesce((select jsonb_agg(d order by data_alteracao desc) from decisoes d),'[]')
) from calendario c
$$;
revoke execute on function public.bm_painel_engenheiro(uuid,uuid) from public,anon,authenticated;
grant execute on function public.bm_painel_engenheiro(uuid,uuid) to service_role;

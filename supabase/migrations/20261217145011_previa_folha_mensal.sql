-- RN-004 e RN-042. Consulta sem reserva, com um único snapshot por mês.
create or replace function public.bm_previa_folha_mensal(p_empresa uuid, p_inicio date)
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
      and m.data >= date_trunc('month', p_inicio::timestamp)
      and m.data < date_trunc('month', p_inicio::timestamp) + interval '1 month'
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
revoke all on function public.bm_previa_folha_mensal(uuid,date) from public, anon, authenticated;
grant execute on function public.bm_previa_folha_mensal(uuid,date) to service_role;

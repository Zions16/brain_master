-- Somente o backend autenticado decide. A segunda tentativa vê o estado já confirmado.
create function public.bm_decidir_medicao(
  p_id uuid, p_obra uuid, p_empresa uuid, p_usuario uuid, p_aprovar boolean, p_motivo text
) returns public.medicao language plpgsql security invoker set search_path = '' as $$
declare
  registro public.medicao;
  anterior text;
begin
  if not exists (select 1 from public.usuario where id=p_usuario and empresa_id=p_empresa and perfil='GESTOR')
    or p_aprovar is null or nullif(trim(p_motivo),'') is null then
    raise exception 'BM_DECISAO_INVALIDA';
  end if;
  select m.* into registro from public.medicao m
    join public.obra o on o.id=m.obra_id
    where m.id=p_id and m.obra_id=p_obra and o.empresa_id=p_empresa for update of m;
  if not found or not (registro.status='pendente_aprovacao' or (p_aprovar and registro.status='pendente')) then
    raise exception 'BM_DECISAO_CONFLITO';
  end if;
  anterior := registro.status;
  update public.medicao set status=case when p_aprovar then 'ativa' else 'cancelada' end,
    aprovado_por=case when p_aprovar then p_usuario else null end
    where id=p_id returning * into registro;
  insert into public.medicao_historico(medicao_id,alterado_por,campo_alterado,valor_anterior,valor_novo,motivo)
    values(p_id,p_usuario,'status',anterior,registro.status,p_motivo);
  return registro;
end $$;
revoke all on function public.bm_decidir_medicao(uuid,uuid,uuid,uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.bm_decidir_medicao(uuid,uuid,uuid,uuid,boolean,text) to service_role;

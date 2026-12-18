begin;
set local role service_role;
do $$
declare
  e uuid; a uuid; d date; p jsonb; k uuid:=gen_random_uuid(); l uuid;
  origem uuid; destino uuid; pessoa jsonb; itens jsonb:='[]'; resumo jsonb;
begin
  select o.empresa_id,u.id,date_trunc('month',m.data)::date into strict e,a,d
  from public.medicao m join public.obra o on o.id=m.obra_id
  join public.usuario u on u.empresa_id=o.empresa_id and u.ativo and u.perfil='GESTOR'
  where (public.bm_previa_folha_mensal(o.empresa_id,m.data)->>'total_bruto')::numeric>0 limit 1;
  p:=public.bm_previa_folha_mensal(e,d);
  begin
    perform public.bm_fechar_folha(gen_random_uuid(),a,k,d,null,p);
    raise exception 'empresa indevida';
  exception when insufficient_privilege then null; end;
  l:=public.bm_fechar_folha(e,a,k,d,'00000000',p);
  assert l=public.bm_fechar_folha(e,a,k,d,'00000000',p);
  assert (select sum(pg.valor_total) from public.folha_item i join public.pagamento pg on pg.id=i.pagamento_id
    where i.lote_id=l and pg.status='pendente')=(p->>'total_bruto')::numeric;
  assert (public.bm_previa_folha_mensal(e,d)->>'total_bruto')::numeric=0;
  insert into public.folha_conta(empresa_id,autor,banco_ispb,agencia,numero,digito,tipo)
    values(e,a,'00000000','001','00001234','0','corrente') returning id into origem;
  for pessoa in select value from jsonb_array_elements(p->'funcionarios') loop
    insert into public.folha_conta(empresa_id,autor,funcionario_id,banco_ispb,agencia,numero,digito,tipo)
      values(e,a,(pessoa->>'funcionario_id')::uuid,'00000000','001','00004321','0','corrente') returning id into destino;
    itens:=itens||jsonb_build_array(jsonb_build_object('funcionario_id',pessoa->>'funcionario_id',
      'conta_id',destino,'desconto','0.01','motivo','Teste'));
  end loop;
  resumo:=public.bm_conferir_lote(e,a,l,origem,itens);
  assert (resumo->>'liquido')::numeric=(p->>'total_bruto')::numeric-jsonb_array_length(itens)*0.01;
  begin
    perform public.bm_conferir_lote(e,a,l,origem,itens,'{}');
    assert false;
  exception when raise_exception then assert sqlerrm='REVISAR_LIQUIDO'; end;
  begin
    perform public.bm_conferir_lote(e,a,l,origem,jsonb_set(itens,'{0,desconto}','"-1.00"'));
    assert false;
  exception when raise_exception then assert sqlerrm='DESCONTO_INVALIDO'; end;
  assert public.bm_conferir_lote(e,a,l,origem,itens,resumo)=resumo;
  assert public.bm_conferir_lote(e,a,l,origem,itens,resumo)=resumo;
  assert (select count(*) from public.folha_aprovacao where lote_id=l)=1;
  begin
    update public.pagamento set observacao='teste' where id in (select pagamento_id from public.folha_item where lote_id=l);
    assert false;
  exception when raise_exception then assert sqlerrm='LOTE_APROVADO'; end;
  begin
    perform public.bm_fechar_folha(e,a,gen_random_uuid(),d,null,p);
    raise exception 'duplicado';
  exception when raise_exception then if sqlerrm <> 'REVISAR_FOLHA' then raise; end if; end;
end;
$$;
rollback;

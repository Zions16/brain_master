begin;
select plan(8);
select is((select count(*) from public.medicao_preco),(select count(*) from public.medicao),
  'Todas as medições têm registro de preço');
select is((select origem from public.bm_preco_anterior(3,30,10)), 'confere_com_servico', 'Preço conferido');
select is((select preco from public.bm_preco_anterior(3,10,5)),3.3333333333::numeric,'Preço reconstruído em dez casas');
select is((select origem from public.bm_preco_anterior(0,1,2)),'nao_reconstruivel','Não divide por zero');
select throws_ok('update public.medicao_preco set pagamento=1','P0001','HISTORICO_IMUTAVEL','Sem alteração');
select throws_ok('delete from public.medicao_preco','P0001','HISTORICO_IMUTAVEL','Sem exclusão');
select throws_ok('truncate public.medicao_preco','P0001','HISTORICO_IMUTAVEL','Sem limpeza');
select ok(not has_table_privilege('authenticated','public.medicao_preco','SELECT')
  and not has_table_privilege('anon','public.medicao_preco','SELECT'),'Cobrança protegida');
select * from finish();
rollback;

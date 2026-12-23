-- RN-062. Um pagamento por funcionário, obra e período. Não usar aprovações ou simulações.
create function public.bm_caixa(p_empresa uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 with registros as (
   select p.*,row_number() over (
     partition by p.obra_id,p.funcionario_id,p.periodo_inicio,p.periodo_fim
     order by (p.status='realizado') desc,p.data_pagamento nulls last,p.created_at,p.id
   ) as ordem
   from public.pagamento p
   join public.obra o on o.id=p.obra_id and o.empresa_id=p_empresa
   join public.funcionario f on f.id=p.funcionario_id and f.empresa_id=p_empresa
   where p.status in ('pendente','realizado')
 ), pagos as (
   select data_pagamento as dia,sum(valor_total*100)::bigint::text as centavos
   from registros where ordem=1 and status='realizado' and data_pagamento is not null
   group by data_pagamento
 )
 select jsonb_build_object(
   'itens',public.bm_lancamentos(p_empresa),
   'folha',coalesce((select jsonb_agg(to_jsonb(pagos) order by dia) from pagos),'[]'::jsonb),
   'duplicados',(select count(*) from registros where ordem>1),
   'sem_data',(select count(*) from registros where ordem=1 and status='realizado' and data_pagamento is null)
 )
$$;
revoke all on function public.bm_caixa(uuid) from public,anon,authenticated;
grant execute on function public.bm_caixa(uuid) to service_role;

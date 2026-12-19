-- A reversão arquiva a aprovação integral e reabre apenas a conferência.
create table public.folha_reversao (
 id uuid primary key default gen_random_uuid(),
 lote_id uuid not null references public.folha_lote,
 empresa_id uuid not null references public.empresa,
 autor uuid not null references public.usuario,
 criado_em timestamptz not null default clock_timestamp(),
 motivo text not null check (length(btrim(motivo)) between 10 and 240),
 aprovado_por uuid not null references public.usuario,
 aprovado_em timestamptz not null,
 resumo jsonb not null,
 unique(lote_id,aprovado_em)
);
alter table public.folha_reversao enable row level security;
revoke all on public.folha_reversao from public,anon,authenticated,service_role;
grant select on public.folha_reversao to service_role;
create trigger proteger_reversao before update or delete or truncate on public.folha_reversao
for each statement execute function public.bm_proteger_preco();

create function public.bm_reverter_folha(p_empresa uuid,p_autor uuid,p_lote uuid,p_aprovado_em timestamptz,p_motivo text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 a public.folha_aprovacao;
 evento uuid;
begin
 if not exists(select from public.usuario where id=p_autor and empresa_id=p_empresa and ativo and perfil in ('GESTOR','FINANCEIRO'))
 then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_lote::text,31));
 select * into a from public.folha_aprovacao where lote_id=p_lote and empresa_id=p_empresa
   and criado_em=p_aprovado_em for update;
 if not found then raise exception 'APROVACAO_ALTERADA'; end if;
 perform 1 from public.pagamento p join public.folha_item i on i.pagamento_id=p.id
   where i.lote_id=p_lote order by p.id for update of p;
 if not found or exists(select from public.pagamento p join public.folha_item i on i.pagamento_id=p.id
    where i.lote_id=p_lote and (p.status<>'pendente' or p.data_pagamento is not null))
 then raise exception 'PAGAMENTO_NAO_PENDENTE'; end if;
 insert into public.folha_reversao(lote_id,empresa_id,autor,motivo,aprovado_por,aprovado_em,resumo)
 values(p_lote,p_empresa,p_autor,btrim(p_motivo),a.autor,a.criado_em,a.resumo) returning id into evento;
 delete from public.folha_aprovacao where lote_id=p_lote and empresa_id=p_empresa;
 return evento;
end $$;
revoke all on function public.bm_reverter_folha(uuid,uuid,uuid,timestamptz,text) from public,anon,authenticated;
grant execute on function public.bm_reverter_folha(uuid,uuid,uuid,timestamptz,text) to service_role;

-- A primeira aprovação mantém o contrato anterior. Após reabrir, uma confirmação
-- antiga não pode aprovar novamente o lote, mesmo que os valores coincidam.
create or replace function public.bm_conferir_lote(p_empresa uuid,p_autor uuid,p_lote uuid,p_origem uuid,p_itens jsonb,p_confirmacao jsonb default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
 l public.folha_lote;
 pessoa jsonb; item jsonb; resumo jsonb; anterior jsonb; linhas jsonb := '[]';
 bruto numeric; desconto numeric; soma numeric := 0; total numeric := 0;
begin
 if not exists(select from public.usuario where empresa_id=p_empresa and id=p_autor and ativo and perfil in ('GESTOR','FINANCEIRO')) then
   raise insufficient_privilege;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_lote::text,31));
 select * into l from public.folha_lote where id=p_lote and empresa_id=p_empresa;
 if not found or jsonb_array_length(p_itens) is distinct from jsonb_array_length(l.previa->'funcionarios')
 or not exists(select from public.folha_conta where empresa_id=p_empresa and id=p_origem and funcionario_id is null
   and (l.banco_ispb is null or banco_ispb=l.banco_ispb)) then raise exception 'LOTE_INVALIDO'; end if;
 perform 1 from public.pagamento p join public.folha_item i on i.pagamento_id=p.id
 where i.lote_id=p_lote order by p.id for update of p;
 for pessoa in select value from jsonb_array_elements(l.previa->'funcionarios') loop
   select value into item from jsonb_array_elements(p_itens) where value->>'funcionario_id'=pessoa->>'funcionario_id';
   if not found or not exists(select from public.folha_conta c join public.funcionario f on f.id=c.funcionario_id
     where c.empresa_id=p_empresa and f.empresa_id=p_empresa and c.id=(item->>'conta_id')::uuid
     and f.id=(pessoa->>'funcionario_id')::uuid) then raise exception 'CONTA_INVALIDA'; end if;
   bruto:=(pessoa->>'bruto')::numeric;
   desconto:=(item->>'desconto')::numeric;
   if desconto is null or desconto<0 or desconto>=bruto or scale(desconto)>2 or
     (desconto>0 and nullif(trim(item->>'motivo'),'') is null) then raise exception 'DESCONTO_INVALIDO'; end if;
   if bruto is distinct from (select sum(p.valor_total) from public.folha_item i join public.pagamento p on p.id=i.pagamento_id
     join public.obra o on o.id=p.obra_id where i.lote_id=p_lote and p.funcionario_id=(pessoa->>'funcionario_id')::uuid
     and o.empresa_id=p_empresa and p.status='pendente') then raise exception 'PAGAMENTOS_ALTERADOS'; end if;
   linhas:=linhas||jsonb_build_array(item||jsonb_build_object('bruto',bruto::text,'liquido',round(bruto-desconto,2)::text));
   soma:=soma+desconto; total:=total+bruto;
 end loop;
 resumo:=jsonb_build_object('lote_id',p_lote,'origem',p_origem,'itens',linhas,'bruto',total::text,
   'descontos',round(soma,2)::text,'liquido',round(total-soma,2)::text);
 if exists(select from public.folha_reversao where lote_id=p_lote) then
   resumo:=resumo||jsonb_build_object('revisao',(select count(*) from public.folha_reversao where lote_id=p_lote));
 end if;
 select a.resumo into anterior from public.folha_aprovacao a where lote_id=p_lote;
 if anterior is not null and anterior<>resumo then raise exception 'LOTE_APROVADO'; end if;
 if p_confirmacao is not null then
   if resumo<>p_confirmacao then raise exception 'REVISAR_LIQUIDO'; end if;
   if anterior is null then
     insert into public.folha_aprovacao(lote_id,empresa_id,autor,resumo) values(p_lote,p_empresa,p_autor,resumo);
   end if;
 end if;
 return resumo;
end;
$$;

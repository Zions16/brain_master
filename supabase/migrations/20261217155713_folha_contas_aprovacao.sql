create table public.folha_conta (
 id uuid primary key default gen_random_uuid(),
 empresa_id uuid not null references public.empresa,
 funcionario_id uuid references public.funcionario,
 banco_ispb text not null check (banco_ispb ~ '^[0-9]{8}$'),
 agencia text not null check (agencia ~ '^[0-9]{1,8}$'),
 numero text not null check (numero ~ '^[0-9]{4,20}$'),
 digito text not null check (digito ~ '^[0-9X]$'),
 tipo text not null check (tipo in ('corrente','poupanca')),
 autor uuid not null references public.usuario,
 criado_em timestamptz not null default now(),
 unique nulls not distinct (empresa_id,funcionario_id,banco_ispb,agencia,numero,digito,tipo)
);
create table public.folha_aprovacao (
 lote_id uuid primary key references public.folha_lote,
 empresa_id uuid not null references public.empresa,
 autor uuid not null references public.usuario,
 criado_em timestamptz not null default now(),
 resumo jsonb not null
);
alter table public.folha_conta enable row level security;
alter table public.folha_aprovacao enable row level security;
revoke all on public.folha_conta,public.folha_aprovacao from public,anon,authenticated,service_role;
grant select,insert on public.folha_conta,public.folha_aprovacao to service_role;

create function public.bm_conferir_lote(p_empresa uuid,p_autor uuid,p_lote uuid,p_origem uuid,p_itens jsonb,p_confirmacao jsonb default null)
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
revoke all on function public.bm_conferir_lote(uuid,uuid,uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.bm_conferir_lote(uuid,uuid,uuid,uuid,jsonb,jsonb) to service_role;
alter table public.folha_conta add column final_conta text generated always as (right(numero, 2)) stored;
create function public.bm_validar_conta() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select from public.usuario where id=new.autor and empresa_id=new.empresa_id and ativo and perfil in ('GESTOR','FINANCEIRO'))
 or (new.funcionario_id is not null and not exists(select from public.funcionario where id=new.funcionario_id and empresa_id=new.empresa_id))
 then raise exception 'CONTA_INVALIDA'; end if;
 return new;
end;
$$;
create trigger validar_conta before insert on public.folha_conta for each row execute function public.bm_validar_conta();
create function public.bm_proteger_aprovacao() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select from public.folha_item i join public.folha_aprovacao a on a.lote_id=i.lote_id where i.pagamento_id=old.id)
 then raise exception 'LOTE_APROVADO'; end if;
 return new;
end;
$$;
create trigger proteger_aprovacao before update on public.pagamento for each row execute function public.bm_proteger_aprovacao();
notify pgrst,'reload schema';
-- Impede que o caminho individual liquide pelo bruto ou cancele um item aprovado.
-- Gatilho instalado após a criação das tabelas abaixo.

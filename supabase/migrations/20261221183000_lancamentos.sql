create table public.financeiro_lancamento (
 id uuid primary key default gen_random_uuid(),
 empresa_id uuid not null references public.empresa,
 obra_id uuid references public.obra,
 categoria text not null check(categoria in ('administrativa','operacional','material','outro','fatura')),
 descricao text not null check(length(trim(descricao)) between 2 and 160),
 centavos bigint not null check(centavos between 1 and 999999999999),
 competencia date not null,
 vencimento date not null,
 baixa date,
 autor uuid not null references public.usuario,
 baixado_por uuid references public.usuario,
 criado_em timestamptz not null default now(),
 check(obra_id is not null or categoria in ('administrativa','operacional')),
 check((baixa is null)=(baixado_por is null))
);
create index financeiro_empresa on public.financeiro_lancamento(empresa_id,vencimento,id);
alter table public.financeiro_lancamento enable row level security;
revoke all on public.financeiro_lancamento from public,anon,authenticated,service_role;
grant select,insert,update(baixa,baixado_por) on public.financeiro_lancamento to service_role;

create function public.bm_validar_lancamento() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='UPDATE' and old.baixa is not null then raise exception 'BAIXADO'; end if;
 if new.obra_id is not null and not exists(select from public.obra where id=new.obra_id and empresa_id=new.empresa_id)
 then raise exception 'OBRA_INVALIDA'; end if;
 if not exists(select from public.usuario where empresa_id=new.empresa_id and ativo and perfil in ('GESTOR','FINANCEIRO')
   and id=case when tg_op='INSERT' then new.autor else new.baixado_por end)
 then raise insufficient_privilege; end if;
 if new.baixa>(now() at time zone 'America/Recife')::date then raise exception 'DATA_FUTURA'; end if;
 return new;
end $$;
revoke all on function public.bm_validar_lancamento() from public,anon,authenticated;
create trigger financeiro_validar before insert or update on public.financeiro_lancamento
for each row execute function public.bm_validar_lancamento();

create function public.bm_lancamentos(p_empresa uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'obra_id',obra_id,'categoria',categoria,
 'descricao',descricao,'centavos',centavos,'competencia',competencia,'vencimento',vencimento,'baixa',baixa)
 order by vencimento,id),'[]'::jsonb) from public.financeiro_lancamento where empresa_id=p_empresa
$$;
revoke all on function public.bm_lancamentos(uuid) from public,anon,authenticated;
grant execute on function public.bm_lancamentos(uuid) to service_role;

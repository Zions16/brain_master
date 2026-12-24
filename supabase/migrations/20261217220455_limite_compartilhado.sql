create table public.limite_api (
  chave text primary key check (chave ~ '^[0-9a-f]{64}$'),
  usos bigint not null,
  fim timestamptz not null
);
create index limite_api_fim on public.limite_api(fim);
alter table public.limite_api enable row level security;
revoke all on public.limite_api from public, anon, authenticated;
grant select,insert,update,delete on public.limite_api to service_role;

create function public.incrementar_limite(p_chave text, p_segundos integer)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  t timestamptz := clock_timestamp();
  registro public.limite_api;
begin
  if p_segundos not between 1 and 86400 then raise exception 'Janela inválida'; end if;
  insert into public.limite_api as l values (p_chave,1,t+make_interval(secs=>p_segundos))
  on conflict(chave) do update set
    usos = case when l.fim <= t then 1 else l.usos+1 end,
    fim = case when l.fim <= t then excluded.fim else l.fim end
  returning * into registro;
  return jsonb_build_object('usos',registro.usos,'espera',greatest(1,ceil(extract(epoch from registro.fim-t))));
end $$;
revoke all on function public.incrementar_limite(text,integer) from public, anon, authenticated;
grant execute on function public.incrementar_limite(text,integer) to service_role;

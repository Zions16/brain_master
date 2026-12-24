create extension if not exists btree_gist with schema extensions;
set search_path = public, extensions;
alter table public.funcionario add unique (empresa_id,id);
alter table public.usuario add unique (empresa_id,id);
alter table public.funcionario add column cadastrado_por uuid,
  add foreign key (empresa_id,cadastrado_por) references public.usuario(empresa_id,id);

create table public.funcionario_obra (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null, funcionario_id uuid not null, obra_id uuid not null,
  inicio date not null, fim date, motivo text,
  criado_por uuid, criado_em timestamptz not null default now(),
  encerrado_por uuid, encerrado_em timestamptz,
  foreign key (empresa_id,funcionario_id) references public.funcionario(empresa_id,id),
  foreign key (empresa_id,obra_id) references public.obra(empresa_id,id),
  foreign key (empresa_id,criado_por) references public.usuario(empresa_id,id),
  foreign key (empresa_id,encerrado_por) references public.usuario(empresa_id,id),
  check (fim is null or fim >= inicio),
  check ((fim is null and motivo is null and encerrado_por is null and encerrado_em is null)
    or (fim is not null and motivo is not null and length(trim(motivo)) between 1 and 240
        and encerrado_por is not null and encerrado_em is not null)),
  exclude using gist (funcionario_id with =, obra_id with =, daterange(inicio,fim,'[]') with &&)
);
create index funcionario_obra_equipe on public.funcionario_obra(empresa_id,obra_id,inicio,fim);
alter table public.funcionario_obra enable row level security;
revoke all on public.funcionario_obra from public, anon, authenticated, service_role;
grant select,insert,update(fim,motivo,encerrado_por) on public.funcionario_obra to service_role;

-- O cadastro antigo não registra a data de entrada na obra. Preservar medições anteriores.
insert into public.funcionario_obra(empresa_id,funcionario_id,obra_id,inicio)
select f.empresa_id,f.id,f.obra_id,least((f.created_at at time zone 'America/Recife')::date,
  (select min(m.data) from public.medicao m where m.funcionario_id=f.id and m.obra_id=f.obra_id))
from public.funcionario f where f.obra_id is not null;

create function public.bm_vinculo_inicial() returns trigger language plpgsql set search_path='' as $$
begin
  insert into public.funcionario_obra(empresa_id,funcionario_id,obra_id,inicio,criado_por)
  values(new.empresa_id,new.id,new.obra_id,(new.created_at at time zone 'America/Recife')::date,new.cadastrado_por);
  return new;
end $$;
create trigger vinculo_inicial after insert on public.funcionario for each row
  when (new.obra_id is not null) execute function public.bm_vinculo_inicial();

create function public.bm_encerrar_vinculo() returns trigger language plpgsql set search_path='' as $$
begin
  if old.fim is not null or new.fim is null then raise exception 'VINCULO_ENCERRADO'; end if;
  if exists(select from public.medicao where funcionario_id=old.funcionario_id and obra_id=old.obra_id
    and data between old.inicio and 'infinity'::date and data>new.fim) then raise exception 'MEDICAO_POSTERIOR'; end if;
  new.encerrado_em := clock_timestamp();
  return new;
end $$;
create trigger encerrar_vinculo before update on public.funcionario_obra for each row execute function public.bm_encerrar_vinculo();

create function public.bm_medicao_alocada() returns trigger language plpgsql set search_path='' as $$
begin
  perform 1 from public.funcionario_obra where funcionario_id=new.funcionario_id and obra_id=new.obra_id
    and inicio<=new.data and (fim is null or fim>=new.data) for share;
  if not found then raise exception 'BM_SEM_ALOCACAO'; end if;
  return new;
end $$;
create trigger medicao_alocada before insert or update of data,funcionario_id,obra_id on public.medicao
  for each row execute function public.bm_medicao_alocada();
revoke execute on function public.bm_medicao_alocada(),public.bm_encerrar_vinculo(),public.bm_vinculo_inicial() from public,anon,authenticated;

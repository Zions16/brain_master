-- Apenas metadados. Informações históricas desconhecidas permanecem nulas.
alter table public.obra
  add column cidade text,
  add column tipo text,
  add column periodicidade text check (periodicidade in ('semanal','quinzenal','mensal')),
  add column avanco_fisico numeric(5,2) check (avanco_fisico between 0 and 100),
  add column codigo text;

with ordem as (
  select id, row_number() over(partition by empresa_id order by created_at,id)::text as n
  from public.obra
)
update public.obra o set codigo='OBR-'||lpad(ordem.n,greatest(3,length(ordem.n)),'0')
from ordem where ordem.id=o.id;
alter table public.obra alter column codigo set not null, add unique(empresa_id,codigo);

create function public.bm_validar_obra() returns trigger language plpgsql set search_path='' as $$
declare n text;
begin
  if tg_op='INSERT' then
    perform pg_advisory_xact_lock(hashtextextended(new.empresa_id::text, 81));
    select (coalesce(max(substr(codigo,5)::bigint),0)+1)::text into n
      from public.obra where empresa_id=new.empresa_id;
    new.codigo:='OBR-'||lpad(n,greatest(3,length(n)),'0');
  elsif new.empresa_id<>old.empresa_id or new.codigo<>old.codigo then
    raise exception 'IDENTIDADE_OBRA_IMUTAVEL';
  end if;
  if new.responsavel_id is not null and (tg_op='INSERT' or new.responsavel_id is distinct from old.responsavel_id)
    and not exists(select from public.usuario where id=new.responsavel_id and empresa_id=new.empresa_id and ativo)
    then raise exception 'RESPONSAVEL_INVALIDO'; end if;
  return new;
end;
$$;
create trigger validar_obra before insert or update on public.obra
for each row execute function public.bm_validar_obra();

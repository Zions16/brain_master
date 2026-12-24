-- Registros exclusivos do simulador. Nenhuma baixa em pagamento.
create table public.folha_simulacao (
 lote_id uuid not null references public.folha_lote,
 aprovado_em timestamptz not null,
 empresa_id uuid not null references public.empresa,
 autor uuid not null references public.usuario,
 criado_em timestamptz not null default now(),
 itens jsonb not null,
 primary key(lote_id, aprovado_em)
);
alter table public.folha_simulacao enable row level security;
revoke all on public.folha_simulacao from public,anon,authenticated,service_role;
grant select,insert,update(itens) on public.folha_simulacao to service_role;

create function public.bm_simular_folha(p_empresa uuid,p_autor uuid,p_lote uuid,p_aprovado timestamptz,p_retorno jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  resumo_atual jsonb;
  linhas jsonb;
  linha jsonb;
  pos int;
begin
 if not exists(select from public.usuario where empresa_id=p_empresa and id=p_autor and ativo and perfil in ('GESTOR','FINANCEIRO')) then
   raise insufficient_privilege;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_lote::text,31));
 select resumo into resumo_atual from public.folha_aprovacao
 where empresa_id=p_empresa and lote_id=p_lote and criado_em=p_aprovado;
 if not found then raise exception 'APROVACAO_INVALIDA'; end if;
 select itens into linhas from public.folha_simulacao
 where lote_id=p_lote and empresa_id=p_empresa and aprovado_em=p_aprovado;
 if p_retorno is null then
   if not found then
     select jsonb_agg(jsonb_build_object('referencia',gen_random_uuid(),'funcionario_id',x->>'funcionario_id',
       'liquido',x->>'liquido','estado','pendente')) into linhas from jsonb_array_elements(resumo_atual->'itens') x;
     insert into public.folha_simulacao(lote_id,aprovado_em,empresa_id,autor,itens)
       values(p_lote,p_aprovado,p_empresa,p_autor,linhas);
   end if;
   return linhas;
 end if;
 select value,ordinality-1 into linha,pos from jsonb_array_elements(linhas) with ordinality
 where value->>'referencia'=p_retorno->>'referencia'
 and value->>'funcionario_id'=p_retorno->>'funcionario_id'
 and value->>'liquido'=p_retorno->>'liquido';
 if not found or coalesce(p_retorno->>'estado','') not in ('aceito','rejeitado') then raise exception 'RETORNO_INVALIDO'; end if;
 if linha->>'estado'=p_retorno->>'estado' then return linhas; end if;
 if linha->>'estado'<>'pendente' then raise exception 'RETORNO_CONFLITANTE'; end if;
 linha:=linha||jsonb_build_object('estado',p_retorno->>'estado','retorno_em',now(),'responsavel',p_autor);
 linhas:=jsonb_set(linhas,array[pos::text],linha);
 update public.folha_simulacao set itens=linhas where lote_id=p_lote and empresa_id=p_empresa and aprovado_em=p_aprovado;
 return linhas;
end $$;
revoke all on function public.bm_simular_folha(uuid,uuid,uuid,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.bm_simular_folha(uuid,uuid,uuid,timestamptz,jsonb) to service_role;

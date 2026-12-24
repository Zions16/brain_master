-- Impede descarte de contas legadas. Exige migração assistida se houver registros.
do $$ begin
 lock table public.folha_conta in access exclusive mode;
 if exists(select from public.folha_conta) then
   raise exception 'Contas existentes exigem conversão assistida antes da migração';
 end if;
alter table public.folha_conta drop column final_conta;
alter table public.folha_conta drop column agencia, drop column numero, drop column digito,
 add column final_conta text not null check(final_conta ~ '^[0-9]{2}$'),
 add column protegido text not null check(protegido like 'v1.%'),
 add column indice_conta text not null check(indice_conta ~ '^[0-9a-f]{64}$'),
 add unique (empresa_id,indice_conta);
end $$;

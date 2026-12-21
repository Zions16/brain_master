alter table public.folha_conta
 add column pix_tipo text check(pix_tipo in ('CPF','CNPJ','Telefone','E-mail','Aleatória')),
 add column pix_protegido text,
 add column pix_indice text,
 add constraint pix_integro check(
 (pix_tipo is null and pix_protegido is null and pix_indice is null) or
 (pix_tipo is not null and pix_protegido is not null and pix_protegido like 'v1.%' and pix_indice is not null and pix_indice ~ '^[0-9a-f]{64}$')),
 add unique(empresa_id,pix_indice);

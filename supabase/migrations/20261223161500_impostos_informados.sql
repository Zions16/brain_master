-- RN-066. Valores informados em centavos, sem estimativa de alíquota.
alter table public.financeiro_lancamento
 drop constraint financeiro_lancamento_categoria_check,
 drop constraint financeiro_lancamento_check,
 add constraint financeiro_categoria check (categoria in ('administrativa','operacional','material','outro','fatura','imposto')),
 add constraint financeiro_escopo check (obra_id is not null or categoria in ('administrativa','operacional','imposto'));

-- Preserva os oito dígitos inteiros existentes e permite seis casas na produção.
alter table public.medicao alter column quantidade type numeric(14,6);

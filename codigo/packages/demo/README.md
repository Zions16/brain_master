# @brain-master/demo

Camada de **demonstração** compartilhada pelo web (`apps/web`) e pelo mobile (`apps/mobile`).
Ver ADR-005 e ADR-006 em `decisoes/arquitetura.md`.

| Arquivo | O que tem |
|---|---|
| `types.ts` | tipos de domínio (campos **propostos** marcados: ainda não existem no banco) |
| `rules.ts` | regras puras: valor = quantidade × preço da data, correção, períodos, imutabilidade |
| `seed.ts` | base fictícia determinística, relativa à data de hoje |
| `db.ts` | carga e gravação da base, com armazenamento injetado pelo app |
| `analise-financeira.ts` | cálculo puro da análise financeira (RN-060 a RN-064), testado em `test/` |
| `financeiro-ficticio.ts` | faturas, custos e despesas **fictícios** derivados das medições (só a fonte demo usa) |
| `repository.ts` | operações e restrições por perfil (espelham a API, **não são segurança**) |
| `format.ts`, `dates.ts` | moeda, datas e unidades em pt-BR |
| `perfis.ts`, `catalogo.ts` | rótulos de perfil, usuários da demo, planos, funções |

Regras deste pacote:
- não importa nada do navegador nem do React Native (só `@brain-master/shared` como **tipo**);
- cada app chama `definirArmazenamentoDemo()` e `definirSessaoDemo()` antes de usar `demoRepository`;
- nada aqui chama a API, o Supabase ou o Stripe.

Typecheck: `npx tsc --noEmit -p packages/demo`.

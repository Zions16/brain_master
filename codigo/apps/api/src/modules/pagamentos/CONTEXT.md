# CONTEXT — Pagamentos

## Responsabilidade
Cálculo, registro e realização de pagamentos por funcionário/período.
Valor sempre calculado server-side com base em medições ativas.

## Arquivos principais
- `pagamentos.service.ts` — cálculo por período, CRUD pagamento
- `pagamentos.controller.ts` — handlers
- `pagamentos.routes.ts` — requer perfil GESTOR ou FINANCEIRO

## Regras de negócio críticas
- `valor_total` calculado no banco (`bm_criar_pagamento` / `bm_realizar_pagamento`), nunca no cliente
- Pagamento realizado é imutável — UPDATE só em status `pendente`
- **Identidade = conjunto de medições** (`pagamento_medicao`, hotfix 2026-12-10): cada medição em no
  máximo um pagamento vigente. Repetição, período sobreposto e requisições simultâneas não pagam o
  mesmo trabalho duas vezes; pagamento por etapas leva só as medições ainda não pagas
  (409 `MEDICOES_JA_PAGAS` quando não sobra nada)
- Prévia (`/calcular`) usa `bm_medicoes_a_pagar`: mesma regra da criação
- Pré-checagem mantida: pagamento pendente com o mesmo período exato → 409
- No `realizarPagamento`: trava a linha, inclui medições do período aprovadas depois do lançamento
  e ainda não pagas, recalcula — tudo numa transação
- Cancelar libera as medições; medição de pagamento realizado não é corrigida nem cancelada
  (409 `MEDICAO_JA_PAGA`, conferido antes de gravar histórico)
- Status: `pendente`, `realizado`, `cancelado`

## Riscos
- Acesso restrito a GESTOR/FINANCEIRO (não ENGENHEIRO)
- FUNCIONARIO acessa seus pagamentos via `/funcionarios/:id/pagamentos` (service.ts)
- Fix DT-001: isolamento por funcionario_id (não por nome) — `listarPagamentosDoFuncionario`
- RLS só de leitura: `pagamento: gestor e financeiro veem` + `pagamento: funcionario ve o proprio`; nenhuma escrita direta (hotfix 2026-12-10)

## Antes de alterar
- [ ] Perfil GESTOR ou FINANCEIRO está na rota?
- [ ] valor_total calculado no backend?
- [ ] Status check antes de UPDATE (pendente → realizado)?
- [ ] Guard DT-001 presente em listarPagamentosDoFuncionario?

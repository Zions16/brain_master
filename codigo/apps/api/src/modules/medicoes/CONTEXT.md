# CONTEXT — Medições

## Responsabilidade
Evento central do produto. Registro de trabalho executado por funcionário em serviço específico.
Gera valor calculado automaticamente. Alimenta o cálculo de pagamento.

## Arquivos principais
- `medicoes.service.ts` — criar, corrigir, cancelar, listar, aprovar
- `medicoes.routes.ts` — rotas por obra (ENGENHEIRO/GESTOR)
- `medicoes.global.routes.ts` — rota global de pendentes (GESTOR)
- `__tests__/medicoes.service.test.ts` — testes unitários

## Regras de negócio críticas
- **NUNCA deletar** — apenas cancelar com motivo obrigatório (mín. 10 chars)
- Correção (RN-003) NÃO altera a medição: `bm_corrigir_medicao` marca a original `corrigida` e cria
  uma NOVA versão (`substitui_id`) `pendente_aprovacao`; a rota devolve a nova versão. Só a versão
  aprovada entra em pagamento. Histórico nas duas versões; `historico` devolve a cadeia inteira
- `corrigida` e `cancelada` são finais (RN-044): corrigir/cancelar a versão antiga → 409 `MEDICAO_SUBSTITUIDA`
- Medição em pagamento realizado: 409 `MEDICAO_JA_PAGA` (RN-043)
- `valor_calculado = quantidade × servico.valor_pagamento` (calculado no backend)
- Só medições com `status = 'ativa'` entram no cálculo de pagamento
- Status: `pendente`, `ativa`, `corrigida`, `cancelada`, `pendente_aprovacao`

## Riscos
- Nunca aceitar `valor_calculado` do cliente — sempre recalcular no servidor
- Verificar `empresa_id` antes de qualquer operação (isolamento multiempresa)
- Engenheiro cria medições em `pendente_aprovacao` — Gestor aprova → muda para `ativa`

## Antes de alterar
- [ ] Regra de não-deleção está sendo respeitada?
- [ ] valor_calculado calculado no backend?
- [ ] empresa_id verificado antes da operação?
- [ ] Testes unitários passando?

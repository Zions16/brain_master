# Regras de Negócio — Brain Master

Documento vivo. Atualizar sempre que uma regra for definida, alterada ou removida.

---

## Medição

### RN-001 — Cálculo do valor da medição
```
valor_calculado = quantidade × servico.valor_pagamento
```
- Calculado no backend no momento do INSERT
- Nunca recalculado retroativamente se o valor do serviço mudar
- Valor no momento da medição é o valor que vale para pagamento

### RN-002 — Medição nunca é deletada
- Status permitidos: `ativa`, `corrigida`, `cancelada`, `pendente`
- DELETE é proibido na tabela `medicao`
- RLS não deve ter política DELETE para nenhum perfil

### RN-003 — Correção de medição exige motivo e gera nova versão
- Campo `motivo` em `medicao_historico` é NOT NULL e mínimo 10 caracteres
- Fluxo: medição original → status `corrigida` (preservada, nada apagado) + NOVA versão ligada a ela
  (`substitui_id`) com status `pendente_aprovacao`
- A nova versão só entra em pagamento depois de aprovada (vira `ativa`); a original nunca mais é paga
- Preço da nova versão: o da medição original (RN-001), não um reajuste posterior
- Medição em pagamento realizado não é corrigida (RN-043): ajuste no próximo período
- Todo registro em `medicao_historico` é imutável (append-only); a correção registra nas duas versões

### RN-004 — Somente medições `ativa` entram no pagamento
- Medições com status `corrigida`, `cancelada` ou `pendente` são ignoradas no cálculo
- Após aprovação, status muda de `pendente` para `ativa`

### RN-005 — Quem pode criar medição
- ENGENHEIRO: cria medição com status `pendente` (aguarda aprovação do gestor)
- GESTOR: cria medição com status `ativa` diretamente (sem aprovação necessária)

---

## Pagamento

### RN-010 — Cálculo do total a pagar
```
total_período = SUM(valor_calculado) WHERE
  funcionario_id = X
  AND data BETWEEN periodo_inicio AND periodo_fim
  AND status = 'ativa'
```

### RN-011 — Pagamento realizado não é revertido
- Uma vez marcado como `realizado`, o pagamento não pode mudar de status
- Ajustes devem ser feitos no próximo período com observação

### RN-012 — Período de pagamento
- Configurável por obra: semanal, quinzenal ou mensal
- Padrão: quinzenal
- Período é definido pelo gestor ao fechar o pagamento

---

## Análise financeira e rentabilidade (2026-12-12)

Implementado em `packages/demo/src/analise-financeira.ts` (função pura, testada) e exposto por
`getAnaliseFinanceira` (GESTOR e FINANCEIRO). Hoje só a demonstração responde, com dados fictícios.

### RN-060 — Definições
- **Receita contratada:** soma dos contratos das obras do filtro. É estoque, não receita do período.
  Não se aplica ao filtro por funcionário.
- **Receita medida:** valor de cobrança (`valor_cobranca_calculado`) das medições vigentes do período.
- **Receita faturada / recebida:** faturas emitidas / recebidas dentro do período.
- **Custos diretos:** mão de obra (`valor_calculado` das medições vigentes) + materiais + outros custos da obra.
- **Despesas indiretas:** gastos da empresa fora da execução das obras, em duas categorias:
  administrativas (escritório, contabilidade e jurídico) e operacionais (veículos, sistemas).
- **Lucro bruto** = receita medida - custos diretos.
- **Resultado antes dos impostos** = lucro bruto - despesas indiretas (ver RN-066). Até 2026-12-12
  chamado "lucro líquido"; o nome mudou porque nenhum imposto é lançado.
- **Margem** = lucro / receita medida, com 1 casa; sem receita, não há margem.

### RN-061 — Só medições vigentes entram
`status = 'ativa'` e sem substituta. Versões corrigidas, canceladas e pendentes de aprovação nunca
são somadas (uma cadeia original → v2 → v3 conta só a v3).

### RN-062 — Pagamentos na análise
- Realizado conta pela `data_pagamento` dentro do período; pendente, pelo fim do período fechado.
- Pendente nunca é somado ao total pago. Cancelado fica fora.
- Um mesmo pagamento (mesmo id, ou mesmo funcionário + obra + período) é contado uma vez; os
  repetidos são informados em `duplicados_ignorados`.

### RN-063 — Rateio em recortes
Com filtro por obra ou funcionário, despesas operacionais (e, por funcionário, materiais, outros
custos e faturas) são rateadas pela participação na receita medida. A resposta marca
`valores_rateados = true` e a tela avisa que são estimativas.

### RN-064 — Contribuição por funcionário não é lucro individual
Contribuição bruta estimada = receita atribuída à produção - mão de obra - custos diretos da obra
rateados. Despesas da empresa não são divididas por pessoa.
**Revisada em 2026-12-14 (decisão D2):** a rentabilidade por funcionário passa a seguir a RN-069,
sem rateio de materiais. Materiais continuam na análise da obra e da empresa. A aba antiga usa a
regra anterior até ser substituída na Entrega B.

### RN-065 — Despesa por competência, sem dupla contagem (2026-12-14)
A despesa entra no resultado pela data de competência. O pagamento muda só o status (paga,
a pagar, atrasada = vencida e não paga); o valor nunca é somado de novo no mês do pagamento.
Despesa ligada a uma obra vai inteira para ela; despesa da empresa (sem obra) é dividida entre
as obras pela receita medida, com distribuição exata em centavos (a soma fecha com o total).

### RN-066 — Impostos não são inventados (2026-12-14)
Nenhuma alíquota é estimada. Enquanto não houver lançamento de impostos, `impostos = null`, o
resultado é identificado como **antes dos impostos** e o demonstrativo mostra "Impostos — não lançados".

### RN-067 — Empresas nunca se misturam (2026-12-14)
O cálculo recebe só obras, funcionários, medições, pagamentos, custos, faturas e despesas da
empresa da sessão; um registro de outra empresa é descartado antes de qualquer soma (teste com mutação).

### RN-068 — Filtro de período na URL (2026-12-14)
Mensal, trimestral, semestral, anual ou personalizado; comparação com o período anterior de mesmo
tamanho ou com o mesmo período do ano anterior (29/02 vira 28/02). O filtro fica na URL e acompanha
abas, cartões e detalhamentos. Padrão: trimestre atual até hoje. Valor inválido volta ao padrão.

## Rentabilidade da produção por funcionário (2026-12-14)
Implementado em `packages/demo/src/rentabilidade-producao.ts` (função pura) e exposto por
`getRentabilidadeProducao` (GESTOR e FINANCEIRO).

### RN-069 — Produção atribuída e contribuição
- **Produção atribuída:** valor de cobrança das medições vigentes que a pessoa executou, na data de
  execução. Não é uma fatia do contrato distribuída de antemão.
- **Contribuição** = produção - custo incorrido. **Margem** = contribuição / produção (só com
  produção positiva). **Retorno sobre custo** = produção / custo (só com custo positivo).
- Estornos entram com sinal; produção negativa deixa a margem indefinida. Não é lucro líquido.

### RN-070 — Custo incorrido × pagamento realizado (decisão D1)
- **Custo incorrido:** mão de obra devida pela produção (`valor_calculado`), reconhecida na data de
  execução, seja qual for a data do pagamento. Situação: pago / pendente / em aberto, pelo
  pagamento que cobre a data.
- **Pagamento realizado:** indicador separado, pela data do pagamento (caixa). Nunca soma ao custo.
- Encargos, benefícios, horas extras e outros custos não existem na base: aparecem como
  "Não informado". Nada é estimado.

### RN-071 — Equipes, funções e tempo
- Cada medição é de uma pessoa com a quantidade dela: num serviço em equipe, a soma por pessoa
  fecha com o total do serviço. Unidades diferentes não se somam.
- Comparação entre pessoas é feita dentro da mesma função (filtro `funcao`).
- Períodos diário, semanal (segunda a domingo), mensal a anual, personalizado e **acumulado desde a
  primeira produção do recorte**. Série por dia (até 14 dias), semana (até 186) ou mês.
- Na demonstração as margens ficam entre 44% e 51% porque a relação entre preço de cobrança e de
  pagamento é fixa por serviço (decisão D3: dados preservados, sem variação artificial).

## Fórmulas consolidadas e reconciliação (2026-12-14, Entrega D)

### RN-072 — Fórmulas de referência
Todas no período filtrado, só com medições vigentes (RN-061) e só da empresa da sessão (RN-067).

| Indicador | Fórmula | Reconhecido em |
|---|---|---|
| Produção atribuída (por pessoa) | Σ `valor_cobranca_calculado` das medições que a pessoa executou | data de execução |
| Receita medida | Σ `valor_cobranca_calculado` | data de execução |
| Custo incorrido = mão de obra | Σ `valor_calculado` (preço de pagamento × quantidade) | data de execução |
| Custos diretos | mão de obra + materiais + outros custos diretos | data do lançamento |
| Lucro bruto | receita medida − custos diretos | — |
| Despesas indiretas | administrativas + operacionais | competência |
| Resultado antes dos impostos | lucro bruto − despesas indiretas | — |
| Contribuição (por pessoa) | produção atribuída − custo incorrido | — |
| Margem | lucro (ou contribuição) ÷ receita (ou produção) × 100, 1 casa; sem receita positiva, não há margem | — |
| Retorno sobre custo | produção ÷ custo incorrido, 2 casas; sem custo, não há retorno | — |
| Pagamento realizado | Σ pagamentos `realizado`, sem repetidos | data do pagamento |
| Pagamento pendente | Σ pagamentos `pendente`, nunca somado ao pago | fim do período fechado |

### RN-073 — Telas diferentes, mesmo número
Painel do gestor, painel financeiro, relatório, análise financeira e rentabilidade por funcionário
mostram o mesmo valor para o mesmo período, ao centavo. Verificado por teste
(`packages/demo/test/reconciliacao.test.ts`). Na API, todas usam o mesmo módulo de cálculo (ADR-014).

### RN-074 — Gráfico não cria número
Um gráfico só desenha valores da resposta do cálculo. Se uma visão refaz uma soma e ela não fecha
com o total, a tela avisa. Sem dado na base, o gráfico mostra estado vazio ou "não informado"
(orçamento, atraso de pagamento de produção, impostos, encargos).

### Precisão
Valores somados em centavos inteiros; quantidades em milionésimos (6 casas). Os preços unitários
(10 casas) já vêm gravados em cada medição.

---

## Materiais

### RN-020 — Alerta de estoque
- Alerta `material_baixo` quando `quantidade_atual <= quantidade_minima`
- Alerta `material_zerado` quando `quantidade_atual = 0`
- Alerta persiste até que compra seja registrada e estoque suba acima do mínimo

### RN-021 — Movimentação de material é auditável
- Toda entrada e saída registra: usuário, data, quantidade, tipo
- Sem DELETE em `movimentacao_material`

---

## Permissões

### RN-030 — Isolamento por empresa
- Todo acesso a dados é filtrado por `empresa_id` do usuário autenticado
- RLS no Supabase garante isso no nível do banco — não apenas no código

### RN-031 — Isolamento por obra (engenheiro)
- ENGENHEIRO acessa apenas obras vinculadas a ele em `obra_usuario`
- GESTOR e FINANCEIRO acessam todas as obras da empresa

### RN-032 — Funcionário acessa apenas os próprios dados
- FUNCIONARIO vê apenas suas medições e pagamentos
- Nunca vê dados de outros funcionários ou valores financeiros da empresa

### RN-033 — Compras não acessa medições nem pagamentos
- Perfil COMPRAS acessa apenas: materiais, estoque, solicitações, alertas
- Sem visibilidade de valores de mão de obra

---

## Integridade

### RN-040 — `medicao_historico` é append-only
- Sem UPDATE e sem DELETE para qualquer perfil, incluindo service_key
- Garantido por política RLS + ausência de endpoint para isso

### RN-041 — `pagamento` com status `realizado` é imutável
- Sem PATCH/PUT no valor ou status após `realizado`
- Correções no próximo período

### RN-042 — Identidade do pagamento são as medições que ele quita
- Uma medição está em no máximo um pagamento vigente (índice único no banco)
- Pagamento cancelado libera as medições para um único novo pagamento
- Recusa por medição já vinculada: 409 `MEDICOES_JA_PAGAS`

### RN-043 — Medição paga é congelada
- Medição em pagamento `realizado` não muda quantidade, valor, status, data nem dono (409 `MEDICAO_JA_PAGA`)

### RN-044 — Versões de medição encerradas
- `corrigida` e `cancelada` são estados finais: a linha não muda mais (409 `MEDICAO_SUBSTITUIDA` ao
  tentar corrigir/cancelar a versão antiga)
- Uma medição tem no máximo uma versão seguinte; só a última versão da cadeia pode estar `ativa`
- Só medição `ativa` entra em pagamento — garantido no banco, para qualquer caminho de escrita

---

*Última atualização: 2026-12-11*

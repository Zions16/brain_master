# API — Rotas e Contratos

## Base URL
`/api/v1`

## Autenticação
Todas as rotas (exceto `/auth/*`) exigem header:
```
Authorization: Bearer <accessToken>
```

---

## AUTH

| Método | Rota | Descrição | Perfil |
|--------|------|-----------|--------|
| POST | `/auth/login` | Login com email/senha | público |
| POST | `/auth/refresh` | Renovar access token | público (com refresh token) |
| POST | `/auth/logout` | Invalidar refresh token | autenticado |

---

## OBRAS

| Método | Rota | Descrição | Perfil |
|--------|------|-----------|--------|
| GET | `/obras` | Listar obras da empresa | GESTOR, FINANCEIRO |
| GET | `/obras/minhas` | Listar obras vinculadas ao usuário | ENGENHEIRO, COMPRAS |
| POST | `/obras` | Criar obra | GESTOR |
| GET | `/obras/:id` | Detalhe da obra | vinculado |
| PATCH | `/obras/:id` | Editar obra | GESTOR |
| PATCH | `/obras/:id/status` | Mudar status (ativa/pausada/encerrada) | GESTOR |

---

## FUNCIONÁRIOS

| Método | Rota | Descrição | Perfil |
|--------|------|-----------|--------|
| GET | `/funcionarios` | Listar funcionários da empresa | GESTOR, ENGENHEIRO |
| POST | `/funcionarios` | Criar funcionário | GESTOR |
| GET | `/funcionarios/:id` | Detalhe do funcionário | GESTOR, ENGENHEIRO |
| PATCH | `/funcionarios/:id` | Editar funcionário | GESTOR |
| GET | `/funcionarios/:id/producao` | Produção total do funcionário por período | GESTOR, ENGENHEIRO |
| GET | `/funcionarios/me/producao` | Minha produção (área do funcionário) | FUNCIONARIO |

---

## SERVIÇOS

| Método | Rota | Descrição | Perfil |
|--------|------|-----------|--------|
| GET | `/obras/:obraId/servicos` | Listar serviços da obra | vinculado |
| POST | `/obras/:obraId/servicos` | Criar serviço | GESTOR |
| PATCH | `/obras/:obraId/servicos/:id` | Editar serviço | GESTOR |
| DELETE | `/obras/:obraId/servicos/:id` | Desativar serviço | GESTOR |

---

## MEDIÇÕES

| Método | Rota | Descrição | Perfil |
|--------|------|-----------|--------|
| GET | `/obras/:obraId/medicoes` | Listar medições da obra | vinculado |
| POST | `/obras/:obraId/medicoes` | Registrar medição | ENGENHEIRO |
| GET | `/obras/:obraId/medicoes/:id` | Detalhe da medição + histórico | vinculado |
| PATCH | `/obras/:obraId/medicoes/:id/corrigir` | Corrigir medição (com motivo) | ENGENHEIRO, GESTOR |
| PATCH | `/obras/:obraId/medicoes/:id/aprovar` | Aprovar medição | GESTOR |
| PATCH | `/obras/:obraId/medicoes/:id/cancelar` | Cancelar medição (com motivo) | GESTOR |
| GET | `/obras/:obraId/medicoes/:id/historico` | Ver histórico de alterações | GESTOR |

---

## PAGAMENTOS

| Método | Rota | Descrição | Perfil |
|--------|------|-----------|--------|
| GET | `/obras/:obraId/pagamentos` | Listar pagamentos da obra | GESTOR, FINANCEIRO |
| GET | `/obras/:obraId/pagamentos/calcular` | Calcular valor a pagar por período | GESTOR, FINANCEIRO |
| POST | `/obras/:obraId/pagamentos` | Registrar pagamento realizado | GESTOR, FINANCEIRO |
| GET | `/funcionarios/me/pagamentos` | Meu histórico de pagamentos | FUNCIONARIO |

---

## DASHBOARD

| Método | Rota | Descrição | Perfil |
|--------|------|-----------|--------|
| GET | `/dashboard/obras` | Resumo de todas as obras | GESTOR |
| GET | `/dashboard/obras/:obraId` | Indicadores detalhados da obra | vinculado |

---

## ANÁLISE FINANCEIRA (proposta, 2026-12-12)

Contrato pronto em `packages/contracts/src/financeiro.ts`; hoje só o modo demo responde. No modo
`api` a operação `getAnaliseFinanceira` devolve `NAO_IMPLEMENTADO` até a rota existir.

| Método | Rota | Descrição | Perfis |
|---|---|---|---|
| GET | `/financeiro/analise?inicio&fim&obra_id&funcionario_id&comparar=anterior\|ano_anterior` | Resumo, mensal, obras, funcionários e pagamentos (`AnaliseFinanceira`) | GESTOR, FINANCEIRO |

Para a rota real faltam no banco: faturas ao cliente e recebimentos, custos de materiais e outros
custos diretos por obra, despesas indiretas (com categoria, subcategoria, fornecedor, vencimento, pagamento, responsável e
comprovante) e lançamento de impostos. A regra de cálculo (RN-060 a RN-068) já está pronta e testada.

Resposta (2026-12-14): `resumo` traz `resultado_antes_impostos`, `margem_antes_impostos`,
`despesas_indiretas` = `despesas_administrativas` + `despesas_operacionais` e `impostos: null`;
`comparacao` {tipo, inicio, fim, rotulo, resumo}; `despesas` (lançamentos detalhados),
`painel_despesas` (por categoria, subcategoria, fornecedor, obra, mês e situação) e `mao_obra`
(produção por funcionário, obra e serviço com pago / pendente / em aberto).

Campos acrescentados na Entrega C (2026-12-14, só aditivos): cada mês de `mensal` traz
`custo_mao_obra`, `custo_materiais`, `custo_outros_diretos`, `despesas_administrativas` e
`despesas_operacionais`; `mensal_obras` traz uma linha por mês e obra (`receita_medida`,
`custos_diretos`, `lucro_bruto`). Os gráficos usam só esses campos (ver `docs/ARQUITETURA_GRAFICOS.md`).

**Regras da rota real (ADR-014):** autorização no servidor (GESTOR e FINANCEIRO; 403 para os demais,
sem nenhum valor na resposta); empresa sempre a da sessão; o mesmo módulo de cálculo usado pelo
painel, pela folha e pelo relatório; dinheiro em centavos; `impostos: null` enquanto não houver lançamento.

### Rentabilidade da produção (proposta, 2026-12-14)

| Método | Rota | Descrição | Perfis |
|---|---|---|---|
| GET | `/financeiro/producao?inicio&fim&desde_inicio&obra_id&funcionario_id&funcao&granularidade&comparar` | Produção, custo incorrido, contribuição, situação do custo e pagamentos por funcionário (`RentabilidadeProducao`, `packages/contracts/src/producao.ts`) | GESTOR, FINANCEIRO |

Para a rota real faltam: vínculo da medição com o item de contrato e, se a empresa quiser, os
custos de encargos, benefícios e horas extras por pessoa. Regra: RN-069 a RN-071.

---

## SITUAÇÃO DA INTEGRAÇÃO (auditoria de 2026-12-14)

- 67 rotas em 14 módulos, testadas localmente (integração 168/168).
- Web e mobile usam a API só para autenticação; as 46 operações de dados do `api-client`
  respondem `NAO_IMPLEMENTADO` (modo DEMO preservado e padrão).
- Operações sem rota e rotas sem tela: `docs/AUDITORIA_HOMOLOGACAO.md`, seção 5.

---

## IMPORTAÇÕES (Central de Importação, 2026-12-10)

| Método | Rota | Descrição | Perfil |
|--------|------|-----------|--------|
| POST | `/importacoes` | Analisa o arquivo e guarda em revisão (não grava no núcleo contratual) | GESTOR |
| GET | `/importacoes` | Lista as importações da empresa | GESTOR |
| GET | `/importacoes/:id` | Detalhe com a análise para revisão | GESTOR |
| POST | `/importacoes/:id/descartar` | Descarta com motivo (definitivo) | GESTOR |

Detalhes: `docs/NUCLEO_CONTRATUAL.md`.

---

## Regras de segurança nas rotas

1. **Isolamento por empresa:** toda query filtra por `empresaId` do usuário autenticado
2. **Isolamento por obra:** ENGENHEIRO só acessa obras em `ObraUsuario` vinculadas a ele
3. **FUNCIONARIO:** só acessa `/funcionarios/me/*` — nunca dados de outros
4. **Medição:** ENGENHEIRO cria, GESTOR aprova (configurável)
5. **Pagamento:** somente GESTOR e FINANCEIRO criam e editam
6. **Rate limiting:** `/auth/login` → máx 5 tentativas por IP por minuto

---

## Estrutura de pasta da API

```
apps/api/
  src/
    modules/
      auth/
        auth.controller.ts
        auth.service.ts
        auth.routes.ts
      obras/
        obras.controller.ts
        obras.service.ts
        obras.routes.ts
      funcionarios/
        funcionarios.controller.ts
        funcionarios.service.ts
        funcionarios.routes.ts
      servicos/
        servicos.controller.ts
        servicos.service.ts
        servicos.routes.ts
      medicoes/
        medicoes.controller.ts
        medicoes.service.ts
        medicoes.routes.ts
      pagamentos/
        pagamentos.controller.ts
        pagamentos.service.ts
        pagamentos.routes.ts
      dashboard/
        dashboard.controller.ts
        dashboard.service.ts
        dashboard.routes.ts
    plugins/
      jwt.ts          ← configuração JWT
      prisma.ts       ← instância Prisma global
      cors.ts
      rateLimit.ts
      helmet.ts
    middlewares/
      autenticar.ts   ← verifica JWT, injeta usuario na request
      autorizar.ts    ← verifica perfil do usuário
      verificarObra.ts ← verifica se usuário tem acesso à obra
    utils/
      calcularPagamento.ts
      gerarTokens.ts
      erros.ts
    app.ts            ← setup do Fastify
    server.ts         ← entrada, escuta na porta
  prisma/
    schema.prisma
    migrations/
  .env.example
```

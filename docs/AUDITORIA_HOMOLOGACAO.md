# Auditoria para homologação — Brain Master (Entrega D)

**Data:** 2026-12-14 · **Branch:** `feat/central-importacao-propostas` (commits locais, sem push)
**Escopo:** código e banco **locais**. Nada foi publicado, conectado à produção nem alterado em produção.

> Teste local não é validação em produção. Todo "funciona" abaixo quer dizer "funciona no ambiente
> local (Supabase local com dados fictícios, web em modo demo)". Produção e staging **não foram
> verificados** nesta auditoria.

Documentos relacionados: `PLANO_FINALIZACAO_BRAIN_MASTER.md` (plano por módulos), `regras/negocio.md`
(RN-060 a RN-074), `decisoes/arquitetura.md` (ADR-014), `docs/ARQUITETURA_GRAFICOS.md`,
`docs/api-rotas.md`, `docs/NUCLEO_CONTRATUAL.md`.

---

## 1. Relatório executivo

**Situação real:** o Brain Master tem hoje **duas metades prontas que ainda não se falam**.

| Metade | Estado | Evidência (2026-12-14) |
|---|---|---|
| Interface web e mobile | Completa **sobre dados fictícios** (modo DEMO). 63 telas web, 31 telas mobile, 5 perfis. | 34 rotas × 1440/412 px sem rolagem lateral, sem tela vazia, sem erro de JavaScript; E2E 28/28 executados passando |
| Backend (API + banco) | Seguro e testado **localmente**: autenticação, isolamento, imutabilidade, pagamentos sem duplicidade | pgTAP 203/203 · integração da API 168/168 (2× seguidas) · unit API 18/18 |
| Ligação entre as duas | **Não existe** para dados. Só login, sessão e cadastro estão ligados. | As 46 operações de dados do `api-client` respondem `NAO_IMPLEMENTADO` |
| Módulo financeiro gerencial | Cálculo pronto e testado, **sem tabelas** para custos de material, outros custos, despesas, faturas e recebimentos | Rota da API só proposta; números da demo vêm de `financeiro-ficticio.ts` |
| Produção | Fora do ar (Railway respondia 404 em 2026-12-07) e sem as migrations das Sprints 1–2 e do hotfix | Não verificado nesta auditoria (sem acesso autorizado) |

**Conclusão:** o produto **não pode receber clientes com dados reais hoje**. Não por defeito de cálculo
ou de segurança encontrado localmente, mas porque nenhuma tela grava ou lê dados reais, o financeiro
não tem onde guardar custos e despesas, e nenhum ambiente fora da máquina local foi validado.
O caminho está na seção 7 (roadmap) e na seção 10 (recomendação).

---

## 2. Auditoria funcional

Legenda das colunas: **Existe** (o que há no código) · **Funciona** (verificado nesta auditoria) ·
**Parcial** · **Depende da API** · **Depende de dados reais** · **Falta desenvolver**.

| Área | Existe | Funciona (local) | Parcial | Depende da API | Depende de dados reais | Falta desenvolver |
|---|---|---|---|---|---|---|
| Painel do gestor | Tela web + mobile; `getDashboard` | Sim, modo demo; "produção do mês" reconcilia com a análise (teste novo) | API só tem `GET /obras/resumo` (parte do painel) | Sim | Sim | Rota completa do painel; alertas reais |
| Painel financeiro | `/financeiro`, mobile `financeiro` | Sim, demo; reconcilia com a análise | API só `GET /relatorios/fechamento` | Sim | Sim | Rota do painel por periodicidade |
| Análise financeira (visão geral) | 13 telas `/financeiro/analise/*`, filtro na URL, drill-down | Sim, demo; 86 testes de cálculo + 11 E2E de gráficos | — | Sim (rota inexistente) | Sim (custos, despesas, faturas) | Rota `GET /financeiro/analise`; tabelas financeiras |
| Resultado | Cascata, demonstrativo, histórico, resultado por obra | Sim; saldos da cascata conferidos em centavos | Impostos não lançados (por decisão, RN-066) | Sim | Sim | Lançamento de impostos (se a empresa quiser) |
| Receitas | Medida, faturada, recebida | Medida: sim (vem das medições). Faturada/recebida: só fictícia | Faturada/recebida | Sim | Sim | Tabela de faturamento e recebimento (ou uso de `documento_fiscal` + recebimento) |
| Custos | Mão de obra, materiais, outros; rosca, mensal, por obra | Mão de obra: sim (medições). Materiais e outros: fictícios | Materiais/outros | Sim | Sim | Tabela de custos diretos por obra |
| Despesas | Mapa por categoria, adm × oper, fornecedor, lançamento | Sim, com dados fictícios identificados | Tudo é fictício | Sim | Sim | Tabela de despesas + formulário "Registrar despesa" |
| Pagamentos (análise) | Status, evolução, por funcionário/obra | Sim; sem duplicidade (teste novo) | "Atrasado" não existe para produção (sem vencimento) | Sim | Sim | Rota; decidir vencimento de pagamento de produção |
| Obras | CRUD, painel da obra, equipe, serviços | Sim, demo; API tem CRUD e membros | Painel da obra na API é parcial; periodicidade/avanço físico | Sim (não ligado) | Sim | Ligar telas; campos propostos |
| Funcionários | CRUD, produção, código de acesso | Sim, demo; API tem CRUD, produção, códigos com hash | — | Sim (não ligado) | Sim | Ligar telas |
| Rentabilidade por funcionário | Painel, 4 visualizações, relatório individual | Sim, demo; reconcilia com a análise | Encargos/benefícios "não informado" | Sim (rota inexistente) | Sim | Rota `GET /financeiro/producao` |
| Central de importação | Pacote `@brain-master/importacao` (xlsx/csv, boletim), 4 rotas da API, tabelas | Pacote 65/65; integração 13 testes; pgTAP | Aprovar = gravar no núcleo contratual não existe; arquivo não é guardado | — (API existe) | Sim (arquivos reais) | **Telas web/mobile**, aprovação com gravação, Storage |
| Contratos e clientes | Tabelas `cliente`, `contrato`, `contrato_item`, `local`, `boletim_*`, `documento_fiscal` com RLS e imutabilidade | Banco: pgTAP | Sem rotas de leitura/escrita; sem telas | Sim | Sim | Rotas e telas |
| Medições | Registro, histórico, cancelamento | API + banco testados (integração) | Telas não ligadas | Sim (não ligado) | — | Ligar telas |
| Correções de medições | Nova versão que exige aprovação (D1), tela demonstrativa | Banco + API testados, inclusive concorrência | Telas não ligadas | Sim (não ligado) | — | Ligar telas |
| Aprovações | Fila, aprovar, rejeitar | API isolada por empresa (S1 corrigido) e testada | Telas não ligadas | Sim (não ligado) | — | Ligar telas |
| Fechamento / folha | Fechamento de várias obras, histórico | Só demo | API calcula por obra; **não há entidade de fechamento** | Sim | — | Entidade e rotas de fechamento |
| Propostas | ADR-012 (Excel pelo pacote original) e análise | — | — | — | Sim (modelos reais) | **Tudo** (gerador, rotas, telas) |
| Relatórios | Tela + impressão | Demo; reconcilia com a análise | API parcial | Sim | Sim | Rota completa |
| Notificações | Tela e contagem | Demo | API só envia e-mail | Sim | — | Rotas e tabela |
| Assinatura (Stripe) | Checkout, portal, status, webhook | Demo visual; API não testada com Stripe real | Trial 7 dias na API × 14 decididos; nenhuma rota bloqueia inadimplente | Sim | Sim | Bloqueio por status; trial 14 |
| Mobile Android | Expo SDK 58, 31 telas, 5 perfis, SecureStore | `tsc` sem erros; abriu no Samsung via Expo Go (2026-12-07, demo) | Modo api só com login; nunca aberto no aparelho em modo api | Sim | Sim | Build EAS (APK), ligação das telas, testes |

---

## 3. Auditoria de segurança

### 3.1 O que foi verificado e está correto (local)

| Controle | Evidência |
|---|---|
| RLS em todas as tabelas | 25 tabelas; teste pgTAP falha se alguma tabela pública não tiver RLS (`hotfix_seguranca.test.sql`) |
| Cliente não escreve no banco | Escrita de `anon`/`authenticated` revogada, inclusive para tabelas futuras (ADR-013) |
| Isolamento entre empresas | Matriz RLS 54/54 combinações sem vazamento; integração: gestor da empresa B não lê nem corrige dados da A; cálculo financeiro descarta registro de outra empresa (teste com mutação) |
| Permissões por perfil | Pacote `permissoes` (9 testes); API por rota; análise financeira só GESTOR/FINANCEIRO (demo: 403 para os outros; E2E: Engenheiro e Funcionário não veem gráficos) |
| Autenticação e JWT | HS256 com emissor e audiência fixos, acesso de 1 h, sessão de 30 dias revogável com rotação; segredo obrigatório, mínimo 32 bytes, diferente do segredo dos códigos |
| Códigos de acesso FUN/ENG | Guardados só como hash; bloqueio por tentativas no banco (`tentativa_acesso`) |
| Rotas protegidas (web) | Middleware redireciona sem sessão; em modo api os tokens ficam em cookies httpOnly e o navegador fala só com o BFF |
| Imutabilidade financeira | Gatilhos impedem apagar medição, alterar histórico e alterar pagamento realizado, **também para a service_role** |
| Correções e aprovações | Correção gera nova versão pendente; versão antiga não é aprovada nem corrigida; 5 correções simultâneas geram 1 versão |
| Pagamento duplicado | Medição em no máximo 1 pagamento vigente (índice único parcial + trava transacional); 8 chamadas simultâneas sobrepostas testadas |
| Arquivos importados | Limite de 20 MB; limites do ZIP conferidos antes de descompactar; nada gravado em disco; hash SHA-256 único por empresa; conteúdo fora dos logs |
| Segredos | Só `.env.example` versionados; nenhum segredo no Git; `SUPABASE_SERVICE_KEY` só na API |

### 3.2 Riscos por criticidade

**P0 — impedem operar com dados reais**

| # | Risco | Evidência | Correção |
|---|---|---|---|
| P0-1 | Dependências de produção com **2 críticas e 10 altas** (`next` 14 e `@sentry/nextjs` críticos; `axios`, `zod`, `postcss`, `follow-redirects`, `form-data`… altas) | `npm audit --omit=dev` em 2026-12-14 | Next 16.5.1 (major, exige regressão completa), Sentry ≥ 10.75.2, demais por atualização |
| P0-2 | Produção não tem as correções de segurança (Sprints 1–2, hotfix P0/P1) e o estado real dela é desconhecido | Migrations só locais; auditoria D4 (somente leitura) não executada | Rodar D4 com autorização → aplicar migrations em staging → depois em produção |
| P0-3 | Nenhum ambiente fora da máquina local foi validado (staging não existe; CI nunca rodou no GitHub) | Sem push; `docs/STAGING_SUPABASE.md` só preparado | Criar staging, rodar pgTAP + integração lá, abrir PR para rodar o CI |

**P1 — corrigir antes da homologação com clientes**

| # | Risco | Correção |
|---|---|---|
| P1-1 | Análise financeira e rentabilidade não têm rota: a permissão hoje é aplicada no repositório da demonstração (navegador) | Rotas na API com `exigir(GESTOR, FINANCEIRO)` e filtro de empresa no servidor; testes de isolamento |
| P1-2 | Rate limit desligado no global e em memória (não vale entre instâncias) | Limite global + armazenamento compartilhado (o login por código já tem bloqueio no banco) |
| P1-3 | Assinatura: nenhuma rota bloqueia empresa inadimplente; trial 7 dias na API × 14 decididos | Bloqueio por status da assinatura; `TRIAL_DAYS = 14` |
| P1-4 | Arquivo importado não é guardado (só hash): sem trilha do original para auditoria | Bucket privado por empresa, política de retenção |
| P1-5 | Testes E2E de autenticação real e privacidade de pagamentos (4) nunca rodaram | Rodar contra staging com usuários de teste |

**P2 — corrigir antes do lançamento**

| # | Risco | Correção |
|---|---|---|
| P2-1 | Cookie de sessão sem a sessão local deixa a tela em branco (modo demo) — **reconfirmado hoje** | Middleware/cliente limpar o cookie e mandar para o login |
| P2-2 | Duas formas de somar dinheiro na demo (painel/relatório arredondam no fim; análise soma em centavos). Hoje reconciliam ao centavo (teste novo), mas são dois caminhos | Na API, um único módulo de cálculo (ADR-014) |
| P2-3 | `@supabase/supabase-js` e `NEXT_PUBLIC_SUPABASE_*` sem uso no web | Remover |
| P2-4 | Lista de `redact` dos logs não reverificada para `token_acesso` e códigos | Conferir e testar |
| P2-5 | Dados pessoais de funcionários (LGPD): sem política de privacidade, retenção e exportação | Política, termos, rotina de exclusão/anonimização |

**P3 — melhorias**

| # | Item |
|---|---|
| P3-1 | 4 avisos de `console` no lint da API |
| P3-2 | Supabase CLI 2.101 (atual 3.6); plugin do Next ausente na config do ESLint |
| P3-3 | Middleware do web só confere a existência do cookie (por desenho: a autorização real é na API) |

---

## 4. Auditoria financeira

### 4.1 Indicadores: fonte, fórmula e situação

| Indicador | Fórmula (RN) | Fonte hoje | Tabela real existe? | Reconciliação verificada |
|---|---|---|---|---|
| Receita medida | Σ `valor_cobranca_calculado` das medições vigentes (RN-060/061) | `medicao` | Sim | Relatório = análise = produção por funcionário (centavos) |
| Receita faturada | Faturas emitidas no período | Fictícia | Parcial (`documento_fiscal`, sem vínculo de recebimento) | Totais da tela = cálculo |
| Receita recebida | Recebimentos no período | Fictícia | Não | Idem |
| Mão de obra (custo incorrido) | Σ `valor_calculado` das medições vigentes, na data de execução (RN-070) | `medicao` | Sim | Painel do gestor, painel financeiro, relatório, análise e produção por funcionário fecham ao centavo |
| Materiais | Lançamentos por obra | Fictícia | Não | Rosca = cartão de custos diretos (E2E) |
| Outros custos diretos | Lançamentos por obra | Fictícia | Não | Idem |
| Despesas administrativas / operacionais | Por competência, sem dupla contagem (RN-065) | Fictícia | Não | Mapa = total do período (E2E e unitário) |
| Resultado antes dos impostos | Receita medida − custos diretos − despesas indiretas; impostos `null` (RN-066) | Calculado | — | Cascata: cada saldo confere; lucro bruto aprovado R$ 121.061,67 travado por teste |
| Rentabilidade por obra | Lucro bruto e resultado após despesas atribuídas (rateio exato em centavos) | Calculado | — | Relatório × análise por obra |
| Rentabilidade por funcionário | Contribuição = produção − custo incorrido; margem = contribuição / produção (RN-069) | Calculado | — | Produção = receita medida; custo = mão de obra |
| Pagamento realizado | Pela `data_pagamento` (caixa); nunca somado ao custo (RN-062/070) | `pagamento` | Sim | Histórico = total pago = Σ por obra = Σ por funcionário; sem registro repetido |

### 4.2 Mesma fonte de cálculo

- Todas as telas de `/financeiro/analise/*` (gráficos, tabelas e cartões) leem **uma única resposta**
  (`calcularAnaliseFinanceira`). As visões dos gráficos (`visao-financeira.ts`, `visao-producao.ts`)
  só reorganizam essa resposta e devolvem `confere = true/false` quando refazem a soma.
- Painel do gestor, painel financeiro, folha e relatório ainda são calculados por funções próprias do
  repositório da demo. O teste novo `packages/demo/test/reconciliacao.test.ts` (6 testes) prova que
  fecham com a análise hoje. Na API, a decisão é um único módulo de cálculo (ADR-014).
- Precisão: dinheiro em centavos inteiros; quantidade com 6 casas; preço com 10 casas.

### 4.3 Duplicidades

- Medição: só a versão vigente entra (cadeia original → v2 → v3 conta só a v3).
- Pagamento: um registro repetido (mesmo funcionário, obra e período) conta uma vez e é informado.
- Despesa: entra pela competência; o pagamento muda só o status.
- Pagamento × custo: indicadores separados; a tela de Pagamentos avisa que pagamento não é custo.

---

## 5. Auditoria de integração

### 5.1 Telas que usam dados fictícios

**Todas** as telas de dados do web e do mobile usam o repositório da demonstração. No modo `api`
funcionam de verdade apenas: login (e-mail e código), cadastro de empresa, recuperação e redefinição
de senha, renovação de sessão e logout. O modo DEMO foi preservado e é o padrão.

### 5.2 Operações sem rota correspondente na API

`getPainelEngenheiro`, `listNotificacoes`, `marcarNotificacoesLidas`, `contarPendencias`,
`concluirOnboarding`, `confirmarFechamento`, `listFechamentos`, `getFechamento`,
`getAnaliseFinanceira`, `getRentabilidadeProducao`, `getMateriais` (Fase 2), `trocarPlano`
(planos múltiplos), `getServico` e lista global de serviços, histórico de preço (`alterarPreco`
sobrescreve), reativação de serviço, lista global de medições com filtros.

### 5.3 Implementadas na API, mas não conectadas

Obras (CRUD, status, membros), funcionários (CRUD, produção, medições, pagamentos, códigos),
engenheiros, serviços por obra, medições (criar, corrigir, aprovar, rejeitar, cancelar, histórico),
fila de aprovação, pagamentos por obra (calcular, criar, realizar, cancelar), empresa, usuários,
convites, billing, **importações** (enviar, listar, detalhe, descartar). Total: 67 rotas em 14 módulos.

### 5.4 Tabelas pendentes no Supabase

Fechamento (e itens), notificações, histórico de preço do serviço, custos diretos por obra
(materiais e outros), despesas indiretas (categoria, subcategoria, fornecedor, vencimento, status,
comprovante), faturamento e recebimento (ou extensão de `documento_fiscal`), orçamento por obra,
lançamento de impostos (opcional), materiais/estoque (Fase 2), propostas.

---

## 6. Matriz final de funcionalidades

Critério: **Web** e **Mobile** = tela pronta e verificada (no modo demo). **API** e **Banco** = rota e
tabela existentes e testadas. **Status** só é **Concluído** quando a funcionalidade opera com dados
reais de ponta a ponta. Interface pronta sozinha nunca é "Concluído".

| Funcionalidade | Web | Mobile | API | Banco | Testes | Status |
|---|---|---|---|---|---|---|
| Modo DEMO (5 perfis, dados fictícios) | Concluído | Concluído | Não aplicável | Não aplicável | Concluído | **Concluído** |
| Login, sessão, recuperação de senha | Concluído | Parcial | Concluído | Concluído | Parcial | Parcial |
| Empresa, usuários e convites | Parcial | Parcial | Concluído | Concluído | Concluído | Parcial |
| Painel do gestor | Concluído | Concluído | Parcial | Parcial | Parcial | Parcial |
| Obras | Concluído | Concluído | Concluído | Concluído | Parcial | Parcial |
| Funcionários e códigos de acesso | Concluído | Concluído | Concluído | Concluído | Concluído | Parcial |
| Serviços e preços | Concluído | Concluído | Parcial | Parcial | Parcial | Parcial |
| Medições | Concluído | Concluído | Concluído | Concluído | Concluído | Parcial |
| Correções de medições | Concluído | Parcial | Concluído | Concluído | Concluído | Parcial |
| Aprovações | Concluído | Concluído | Concluído | Concluído | Concluído | Parcial |
| Pagamentos (criar, realizar, cancelar) | Concluído | Concluído | Concluído | Concluído | Concluído | Parcial |
| Fechamento e folha | Concluído | Concluído | Parcial | Pendente | Parcial | Pendente |
| Painel financeiro | Concluído | Concluído | Parcial | Parcial | Parcial | Parcial |
| Análise: resultado | Concluído | Pendente | Pendente | Pendente | Concluído | Pendente |
| Análise: receitas | Concluído | Pendente | Pendente | Parcial | Concluído | Pendente |
| Análise: custos | Concluído | Pendente | Pendente | Parcial | Concluído | Pendente |
| Análise: despesas | Concluído | Pendente | Pendente | Pendente | Concluído | Pendente |
| Análise: pagamentos | Concluído | Pendente | Pendente | Concluído | Concluído | Pendente |
| Rentabilidade por obra | Concluído | Pendente | Pendente | Parcial | Concluído | Pendente |
| Rentabilidade por funcionário | Concluído | Pendente | Pendente | Concluído | Concluído | Pendente |
| Central de importação | Pendente | Pendente | Parcial | Parcial | Concluído | Pendente |
| Contratos, clientes e boletins | Pendente | Pendente | Pendente | Concluído | Parcial | Pendente |
| Propostas (Excel) | Pendente | Não aplicável | Pendente | Pendente | Pendente | Pendente |
| Relatórios | Concluído | Concluído | Parcial | Parcial | Parcial | Parcial |
| Notificações | Concluído | Concluído | Pendente | Pendente | Pendente | Pendente |
| Painel do engenheiro | Concluído | Concluído | Pendente | Parcial | Parcial | Pendente |
| Minha produção (funcionário) | Concluído | Concluído | Parcial | Concluído | Parcial | Parcial |
| Assinatura (Stripe) | Parcial | Parcial | Parcial | Parcial | Pendente | Parcial |
| Materiais e estoque (Fase 2) | Parcial | Parcial | Pendente | Pendente | Pendente | Pendente |
| App Android instalável | Não aplicável | Parcial | Não aplicável | Não aplicável | Pendente | Pendente |

Resumo: **1 Concluído** (modo DEMO), **14 Parcial**, **15 Pendente**.

---

## 7. Roadmap para lançamento

Esforço em ordem de grandeza para **uma pessoa desenvolvendo**: P ≈ 1 semana · M ≈ 2–3 semanas ·
G ≈ 4 semanas ou mais. São estimativas para planejar, **não prazos garantidos**; dependem das
decisões da usuária e do que a homologação encontrar.

| Fase | Conteúdo | Esforço | Depende de |
|---|---|---|---|
| 1. Correções críticas | Next 16.5 + Sentry e demais dependências (com E2E completo como regressão); P2-1 (tela em branco); trial 14; rate limit global; remover Supabase do web; push + PR para o CI rodar no GitHub | M | Autorização de push |
| 2. Integração da API | Ligar as 46 operações por módulo (obras → funcionários → serviços → medições/aprovações → pagamentos → fechamento → relatórios); criar rotas faltantes (5.2); mover o cálculo financeiro para um módulo único usado pela API (ADR-014); rotas da análise e da produção; aprovar importação → núcleo contratual | G (a maior fase) | Fase 1 |
| 3. Dados reais | Tabelas financeiras (5.4) com RLS e imutabilidade; formulários de custo e despesa; telas da Central de Importação; importação dos dados da primeira empresa; auditoria D4 da produção | G | Fase 2; decisões D3, D6, D7, D9, D10; staging |
| 4. Homologação web | Staging (Supabase + API + Vercel Preview acessível); roteiro por perfil; empresa fictícia e depois cópia de uma real; E2E em modo api | M | Fases 2–3; escolha do hosting |
| 5. Homologação Android | Build EAS (APK interno); modo api no Samsung; sessão no SecureStore; uso em campo (sinal fraco) | M | Fase 4 |
| 6. Segurança e testes | Revisão OWASP das rotas novas; matriz RLS em staging; teste de carga; restauração de backup; LGPD (P2-5) | M | Fases 4–5 |
| 7. Preparação para produção | Aplicar migrations após D4; segredos nos provedores; domínio; Stripe em modo real; e-mail com domínio próprio; backups; monitoramento; rotina de suporte | M | Fase 6; decisões comerciais |
| 8. Lançamento | Piloto com 1–2 empresas, acompanhamento diário, correções, depois abertura | P + acompanhamento | Fase 7 |

As fases 5 e 6 podem andar em paralelo à 4. A fase 3 pode começar pelas tabelas enquanto a 2 avança.

---

## 8. Testes finais (2026-12-14)

| Teste | Resultado |
|---|---|
| Lint (turbo) | OK; 4 avisos de `console` na API (anteriores) |
| Type-check (turbo, 9 pacotes) | OK |
| Testes unitários | demo 86 · importação 65 (+1 pulado: exige o arquivo real fora do Git) · API 18 · api-client 11 · permissões 9 |
| pgTAP (Supabase local) | 203/203 |
| Integração da API (Supabase local) | 168/168, duas execuções seguidas, depois de corrigir um teste instável (ver abaixo) |
| E2E Playwright (web modo demo) | 28 passaram · 4 pulados (ver "não executados") |
| Build web | OK |
| Verificação mobile | `tsc --noEmit` sem erros |
| Responsividade 1440 e 412 px | 34 rotas do gestor + tela inicial dos outros 4 perfis: sem rolagem lateral, sem tela vazia, sem erro de JavaScript |

**Teste instável corrigido:** "5 correções simultâneas" usava quantidades 3 a 7 com vencedor aleatório;
quando a vencedora era 4, o teste seguinte corrigia para 4 e o banco recusava, corretamente, "quantidade
igual à original". Defeito do teste, não do produto (chance de 1 em 5). Agora usa 5 a 9.

**Não executados (e por quê):**
- 4 E2E em modo api (`auth.spec.ts`, `privacidade-pagamentos.spec.ts`): exigem web em modo api, API e credenciais de teste.
- App no aparelho Android, build EAS e modo api no celular: sem aparelho/emulador nesta sessão.
- CI no GitHub: depende de push (não autorizado).
- Qualquer teste em staging ou produção: ambientes não existem ou sem autorização.
- Stripe real, e-mail real (Resend), teste de carga, restauração de backup.

---

## 9. Pendências

**Decisões da usuária:** autorizar o push e o PR; acesso à Preview da Vercel; hosting da API e região
do Supabase; criar o staging; autorizar a auditoria D4 (somente leitura) em produção; D3 (engenheiro e
preços), D6, D7, D9, D10 da Central de Importação; vencimento para pagamento de produção (para existir
"atrasado"); orçamento por obra (formato); lançamento de impostos (se e como).

**Técnicas:** fases 1 a 8 do roadmap; P0 a P2 da seção 3.

---

## 10. Recomendação

Para o Brain Master receber clientes e operar com dados reais faltam, nesta ordem:

1. **Ligar as telas à API** (fase 2). Hoje nenhuma tela grava ou lê dado real; é a maior lacuna.
2. **Criar as tabelas financeiras** (fase 3). Sem elas, receita faturada/recebida, materiais, outros
   custos e despesas continuam fictícios, e o módulo financeiro não pode ir para o cliente.
3. **Fechar os P0** (dependências críticas, produção sem as correções, nenhum ambiente validado).
4. **Homologar em staging** (web e Android) com um piloto antes de abrir.

O que já está pronto e não precisa ser refeito: regras de negócio e cálculo financeiro (testados ao
centavo), segurança do banco e da API (RLS, isolamento, imutabilidade, pagamentos sem duplicidade) e
a interface completa. O próximo passo concreto recomendado é a **fase 1 junto com o primeiro módulo
da fase 2 (obras)**, para provar o caminho tela → API → banco de ponta a ponta antes de repetir para
os demais.

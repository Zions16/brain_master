# Última Sessão

## Data
2026-11-28 (interface) · 2026-11-30 (demo na Vercel + app mobile) · 2026-12-04/07 (mobile no Expo Go + SDK 58) · 2026-12-07 (Sprint 1: infra e segurança) · 2026-12-09 (Sprint 2: autenticação) · 2026-12-10 (Central de Importação + Propostas: análise) · 2026-12-14 (financeiro gerencial, Entregas A–D)

## Sessão 2026-12-14 (fim): Entregas A–D da rentabilidade e do financeiro (sem push)
- Branch `feat/central-importacao-propostas`, commits locais.
- **Entrega A/B — rentabilidade por funcionário:** custo incorrido × pagamento realizado (RN-069 a
  RN-071), 4 visualizações (barras, dispersão, rosca, tabela), relatório individual, filtro por função.
- **Entrega C — gráficos financeiros:** cascata do resultado, mapa de despesas, roscas de custos e
  pagamentos, comparações e evolução por obra, orçado × realizado em estado vazio; filtros mantidos em
  todo clique. Variações ocultas no acumulado (não há período de comparação).
- **Entrega D — auditoria:** `docs/AUDITORIA_HOMOLOGACAO.md` (funcional, segurança P0–P3, financeira,
  integração, matriz, roadmap em 8 fases, recomendação). ADR-014, RN-072 a RN-074,
  `docs/ARQUITETURA_GRAFICOS.md`, atualização do plano e de `docs/api-rotas.md`.
- Teste novo `packages/demo/test/reconciliacao.test.ts`: painel, painel financeiro, relatório, análise
  e rentabilidade fecham ao centavo.
- Teste instável corrigido na integração (correções simultâneas: quantidades 5–9).
- Testes: unitários 189 · pgTAP 203 · integração 168 (2×) · E2E 28 (+4 que exigem modo api) ·
  turbo 22/22 · build · mobile tsc · 34 rotas × 1440/412 sem rolagem lateral.
- Achados: dependências de produção com 2 críticas e 10 altas; tela em branco com cookie sem sessão
  (demo) continua; nenhuma operação de dados ligada à API.
- Capturas: `~/Brain Master/revisao/prints-entrega-d-2026-12-14/` e `prints-financeiro-2026-12-14/`.

## Sessão 2026-12-14: Expansão do módulo financeiro, Entrega 1 (web, modo demo; sem push)
- Branch `feat/central-importacao-propostas`, commits locais (não enviados).
- "Lucro líquido" virou **Resultado antes dos impostos** (RN-066, impostos = null, nada estimado);
  despesas indiretas separadas em administrativas e operacionais, com fornecedor, responsável,
  vencimento, status e comprovante (fictícios e identificados). Valores históricos preservados
  (R$ 86.800 de despesas e R$ 121.061,67 de lucro bruto em jul–dez/2026, travados por teste).
- Filtro de período na URL (RN-068): mensal/trimestral/semestral/anual/personalizado, comparação com
  período anterior ou mesmo período do ano anterior; acompanha abas e cartões.
- Drill-down: cartões e rankings clicáveis → Resultado, Lucro bruto, Receita, Custos, Mão de obra,
  Materiais/Outros (+ lançamento), Despesas (categoria, subcategoria, fornecedor, status + lançamento),
  Pagamentos com recorte por status. Isolamento por empresa (RN-067) com teste de mutação.
- Testes: demo 35 (cálculo, filtro, permissões por perfil) · E2E Playwright 7 (navegação + bloqueio do
  ENGENHEIRO; `@playwright/test` 1.66 instalado como devDependency do web) · turbo 22/22 · build OK.
- Capturas: `~/Brain Master/revisao/prints-financeiro-2026-12-14/`.
- Pendente (Entrega 2, precisa de decisão): fluxo de caixa, orçamento da obra (não há dado de
  orçamento), cenários de obra com prejuízo/atrasos (mexe nos números históricos), formulário
  "Registrar despesa", painel comparativo de funcionários por função, auditoria do roadmap (Fase 7).

## Sessão 2026-12-12: Análise financeira e rentabilidade (web, modo demo)
- Novo módulo `/financeiro/analise` (GESTOR e FINANCEIRO): Visão geral, Rentabilidade por obra
  (+ detalhe), Rentabilidade por funcionário (+ detalhe) e Pagamentos. Filtros de período, empresa
  (só a própria), obra e funcionário, mantidos entre as abas.
- Cálculo em `packages/demo/src/analise-financeira.ts` (RN-060 a RN-064), 13 testes. Lançamentos
  fictícios (faturas, materiais, outros custos, despesas) derivados das medições da base demo em
  `financeiro-ficticio.ts`; nada é guardado nem misturado a dados reais.
- Contrato `AnaliseFinanceira` em `packages/contracts/src/financeiro.ts`; rota proposta em
  `docs/api-rotas.md`. Modo api responde NAO_IMPLEMENTADO.
- Achado (não corrigido, anterior a esta entrega): cookie `bm_token` sem a sessão no localStorage
  deixa o app em branco (o middleware manda para /dashboard e o cliente não tem usuário).

## Sessão 2026-12-11: FINALIZAÇÃO DO HOTFIX P0 + P1 (decisões D1–D4 aprovadas)
- **D1:** `20261210000002_hotfix_versao_medicao_e_rls_obra.sql` — correção gera nova versão (`substitui_id`,
  `pendente_aprovacao`), original `corrigida` imutável (RN-044), uma versão seguinte por medição, vínculo de
  pagamento só com medição ativa; `bm_corrigir_medicao` / `bm_versoes_medicao`; preço da original (RN-001).
- **D2:** recursão 42P17 de `obra`/`obra_usuario` resolvida com funções SECURITY DEFINER mínimas;
  `obra_vinculada` confere empresa também no vínculo. Matriz RLS: 54/54 combinações executáveis, 0 vazamento.
- **D3:** recusa por medição já vinculada sempre 409 `MEDICOES_JA_PAGAS` (pré-checagem `CONFLITO` removida);
  novo `MEDICAO_SUBSTITUIDA`. Web/mobile ainda não chamam essas rotas (api-client: NAO_IMPLEMENTADO).
- **D4:** `supabase/auditoria/` — auditoria READ ONLY dos pendentes (7 situações), previsão = migration em 9/9.
- **429:** causa real = PostgREST 503 logo após `db reset` + bloqueio fail closed; global-setup espera o
  banco. 3 execuções seguidas 167/167. (Diagnóstico de 12-10 sobre o GoTrue estava errado.)
- **Testes:** pgTAP 203/203 · integração 168/168 (2× seguidas; inclui correções sucessivas) · unit API 18/18 · turbo lint+type-check+test
  21/21 · mobile tsc 0 · 3 mutações detectadas.
- Diff do hotfix inteiro: `~/Brain Master/revisao/hotfix-p0-p1-diff-20261211/`.
- 2026-12-12: tela demonstrativa `/medicoes/correcao-demonstracao` (web, dados fictícios): cadeia
  original → v2 → v3 aprovada, histórico e cálculo do pagamento. Commits locais organizados.

## Sessão 2026-12-10 (3ª continuação): HOTFIX DE SEGURANÇA P0 + P1
Pedido: corrigir os achados da auditoria das 14 falhas. Backup antes: `~/Brain Master/revisao/backup-antes-hotfix-20261210-182430/`.
- **P0:** `20261210000001_hotfix_escrita_direta_e_pagamento.sql` revoga toda escrita de anon/authenticated (9 tabelas
  antigas + default privileges), apaga 13 políticas de escrita, tira leitura de anon. Web/mobile não escrevem no
  Supabase (dependência `@supabase/supabase-js` do web e `NEXT_PUBLIC_SUPABASE_*` sem uso).
- **P1:** `pagamento_medicao` (medição em no máximo 1 pagamento vigente, índice único parcial, FKs compostas);
  `bm_criar_pagamento`/`bm_realizar_pagamento` transacionais com trava; medição paga congelada (RN-043).
  API usa as funções; 409 `MEDICOES_JA_PAGAS` / `MEDICAO_JA_PAGA`.
- **Testes:** pgTAP 139/139 (48 novos) · integração 159/159 com janela de login limpa · unit API 17/17 ·
  turbo lint+type-check 17/17 · mobile tsc 0. Concorrência real: 6 POST simultâneos → 1 criado; 8 RPC
  simultâneas sobrepostas → cada medição 1 vez; 4 realizações simultâneas → 1.
- **Achados de ambiente:** segfault do Postgres local (imagem 17.6.1.106) com SET ROLE + função negada;
  limite de login do GoTrue local faz a suíte falhar se rodada 2× em 5 min.
- Sem commit, sem push.

## Sessão 2026-12-10 (2ª continuação): PRECISÃO + NÚCLEO CONTRATUAL + SEGURANÇA + INTEGRAÇÃO
Pedido: precisão 10/6/2, revisão do B1 antes do commit, núcleo contratual, segurança, integração com o B1.
- **Precisão:** `Preco10` (10 casas) no pacote; tolerância zero por linha; alerta `DIFERENCA_DE_ARREDONDAMENTO`.
  Real: período R$ 73.734,00 (bate); F48 ,08 × linhas ,07 explicado. Com 6 casas havia erro escondido (item 1 ,76×,75).
- **Banco:** `20261210000000_nucleo_contratual.sql` — arquivo, importacao, cliente, contrato, contrato_composicao,
  local, contrato_item, boletim_medicao, boletim_item, documento_fiscal, auditoria_contratual. FKs compostas por
  empresa; RN-050..056 por trigger; RLS só leitura GESTOR/FINANCEIRO; `bm_registrar_importacao` (só service_role).
- **API:** módulo `importacoes` (POST/GET/GET :id/descartar), só GESTOR; matriz +12 ações; validators e contracts.
- **Testes:** pgTAP 91/91 · integração 144/144 · importacao 66/66 (com real) · turbo 21/21 · mobile tsc OK ·
  4 mutações detectadas. pgTAP achou bug real (CHECK com NULL) → corrigido.
- **Revisão de dados reais:** doc de análise tinha CNPJs/chave/endereço reais → trocados; cópia completa fora do Git.
- Sem commit (aguarda aprovação do diff). Doc: `docs/NUCLEO_CONTRATUAL.md`.

## Sessão 2026-12-10 (continuação): ENTREGA B1 — extração sem gravação
Decisões da usuária: D1 extração primeiro · D4 sem IA · D5 6 casas + centavo por linha · D8 originais fora do Git.
- **Pacote `codigo/packages/importacao`** (sem rede/banco): detector por conteúdo, ZIP em memória com limites,
  XML via `saxes` sem DOCTYPE, leitor .xlsx próprio (fórmulas compartilhadas, cache, datas, mesclas, comentários),
  CSV pt-BR/1252, classificador, extrator de boletim (cabeçalho de 4 linhas mescladas), recálculo em BigInt,
  registros sugeridos com origem. ExcelJS descartado (unzipper/uuid com alertas). Ver `CONTEXT.md` do pacote.
- **Fixtures:** originais + script de anonimização em `~/Brain Master/fixtures-reais/` (fora do Git);
  `test/fixtures/boletim-exemplo-anonimo.xlsx` versionável (valores × 1,25, mesmas fórmulas e formas).
- **Testes:** 61 + 1 real (`BM_FIXTURES_REAIS=...`), turbo 21/21, 3 mutações detectadas; números conferidos em Python.
- **Achado D5:** preço com 6 casas dá o período do arquivo real R$ 0,01 acima (73.734,01); 10 casas bate.
  Correção da análise: 10 itens `un` fracionados (não 11).
- Sem commit. Branch `feat/central-importacao-propostas`.

## Sessão 2026-12-10: CENTRAL DE IMPORTAÇÃO + GERADOR DE PROPOSTAS — Entrega A (análise)
Branch **`feat/central-importacao-propostas`** (a partir da Sprint 2), **sem commit, sem push**. Nenhum código nem migration.
Sprint 2 reverificada antes: pgTAP 40/40, integração 131/131, turbo 18/18.

- **Documento:** `docs/CENTRAL_IMPORTACAO_PROPOSTAS.md`; ADR-011 (pipeline) e ADR-012 (Excel por edição do XML) propostos.
- **Planilha BM Tech Norte:** 1 aba, 2 blocos × 17 serviços; preço = composição × % MO × fração da etapa; medição do
  período estimada por pesos de setor. Erros: saldo financeiro subestimado em **R$ 12.028,67** (item 17 do bloco B fora
  das somas), fórmulas de acumulado ausentes nas linhas 38–44, `G42=G41/5`; obra/contratante ausentes.
- **NFS-e nº 12:** texto nativo (sem OCR); chave confere com CNPJ/número/competência; **não corresponde à planilha**
  (outro serviço, valor, local e pedido) → associação automática tem de falhar.
- **Spike:** ExcelJS 4 abre e salva perdendo as 11 formas e duplicando a validação de dados.
- **Divergências D1–D10** aguardam a usuária: destinos não existem no banco (núcleo contratual primeiro); `medicao` é
  produção, não medição do cliente; perfis Encarregado/RH não existem; IA e LGPD; precisão `numeric(10,2)`;
  nenhum modelo de proposta recebido; documentos reais fora do Git.

## Sessão 2026-12-08/09: SPRINT 2 — autenticação real, usuários, empresas e permissões
Branch **`feat/sprint2-autenticacao`** (a partir da Sprint 1), **só commits locais, sem push**.
Backup: `~/Brain Master/backups-mobile/obrasapp-pre-sprint2-*`. Detalhes: `docs/SPRINT2_AUTENTICACAO.md`; ADR-010.

- **Arquitetura (ADR-010):** a API emite todos os tokens; senha conferida no banco (`bm_verificar_senha`)
  porque o GoTrue limita sign-in por IP (todas as chamadas da API saem do mesmo IP); token do Supabase não é
  mais aceito; `autenticar` confere sessão + conta + empresa e usa o perfil atual do banco.
- **API:** login (bloqueio por e-mail+IP e por IP), cadastro, renovar, logout, encerrar todas, recuperar/redefinir
  senha, `/auth/eu`, `/empresa`, `/usuarios`, convites (7 dias, uso único, aceite atômico), revogar código.
- **Auditoria de RLS achou 3 falhas** (exploráveis com a anon key + login próprio): gestor de B se vinculava a obra
  de A (`obra_usuario`), histórico imutável gravável em medição de outra empresa, hash do código legível por
  colegas → corrigidas e testadas (pgTAP 40/40).
- **Web:** BFF com cookies httpOnly (CSRF por Origin, repasse de IP com `BFF_SEGREDO`), login/cadastro/recuperação/
  convite reais, perfil com dados reais; modo demo intacto. Verificado ponta a ponta no navegador.
- **Mobile:** mesmo gestor de sessão (refresh no SecureStore); login/cadastro/recuperação/perfil reais no modo api;
  patches do SDK 58 do expo-doctor. **Não aberto em aparelho.**
- **Testes:** integração 131/131, pgTAP 40/40, turbo 18/18, 6 mutações detectadas.
- **Achados:** a imagem local do Supabase dá segfault ao chamar função sem EXECUTE após SET ROLE (não acontece pelo
  PostgREST); tempo de login revelava e-mails com bcrypt de custo diferente no seed (corrigido para custo 10).
- **Pendências da usuária:** push/PR (3 branches); hosting (região do Supabase); staging + RESEND; abrir o mobile no
  Samsung no modo api (precisa da API acessível na rede).

## Sessão 2026-12-07 (noite): SPRINT 1 — infraestrutura e segurança
Branch **`feat/sprint1-infra-seguranca`** (criada a partir de `feat/mobile-sdk-58`), **só commits locais, sem push**.
Backups: `~/Brain Master/backups-mobile/obrasapp-pre-sprint1-*.tar.gz` + `obrasapp-git-pre-sprint1-*.bundle`.
Detalhes técnicos: `docs/SPRINT1_API.md`.

- **Git:** as 78 alterações viraram 3 commits na `feat/mobile-sdk-58` (demo extraído, mobile SDK 58, docs);
  a sprint tem mais 6 commits (banco, Fastify 5, pacotes + DATA_MODE, segurança da API, CI, docs).
- **Supabase local** (CLI 2.101 + Docker): as migrations **não subiam do zero** (função usada antes de existir e
  versões repetidas) → renomeadas/antecipadas sem mudar conteúdo. 13 migrations + `seed_teste.sql` (2 empresas,
  5 perfis, só fictício). pgTAP **26/26**.
- **Fastify 5.12.8 + @fastify/jwt 10.2.9** (fast-jwt 6.3.7): `npm audit` da API sem críticas.
- **S1, S3, S4, S5, S6, S7 e RN-033 corrigidos e testados.** Bug achado pelos próprios testes: `expiresIn`
  numérico no @fastify/jwt é em segundos (o token duraria ~41 dias) → `'3600s'` + teste de `exp - iat`.
- **Pacotes:** `contracts` (Repository explícito; demo `satisfies`), `permissoes` (matriz), `api-client`.
- **DATA_MODE** no web (webpack) e no mobile (Metro): modo `api` sem a base fictícia no bundle (verificado).
- **Testes:** API 16 unitários + **72 de integração** (estáveis em 2 execuções), permissões 8, api-client 11,
  turbo lint/type-check/test 18/18, `next build` e `expo export` nos 2 modos, expo-doctor 20/20, docker build +
  container (sai com 1 sem segredo). Prova de mutação: 7 falhas com as proteções removidas.
- **CI:** novo job com pgTAP + integração; o filtro `!@brain-master/mobile` quebrava o lint desde que o mobile
  saiu dos workspaces (corrigido). **Não rodou no GitHub** (sem push).
- **Docs:** `docs/HOSTING_API_COMPARACAO.md` (aguarda região do Supabase), `docs/TRILHA_S8_WEB.md`,
  `docs/STAGING_SUPABASE.md` (preparado, não criado), ADR-007/008/009 e decisões aprovadas.
- **Pendências da usuária:** autorizar push/PR; informar região do Supabase e escolher hosting; autorizar criação
  do staging; aprovar trilha S8.

## Sessão 2026-12-07 (tarde): auditoria para a finalização do produto
- O mobile SDK 58 **abriu no Samsung pelo Expo Go** (confirmado pela usuária).
- Auditoria completa (Git, arquitetura, segurança). Resultado em
  **`PLANO_FINALIZACAO_BRAIN_MASTER.md`** (raiz do projeto). Nada foi implementado nem commitado.
- **Achados confirmados no código:**
  - Vazamento entre empresas em `GET /medicoes/pendentes` (`listarPendentesAprovacao` ignora
    `_empresaId`).
  - `JWT_SECRET` com valor padrão fora de `production`.
  - RN-031 e RN-032 não aplicadas na API.
  - Códigos FUN/ENG com `Math.random` e 5 caracteres.
  - Nenhum trigger de imutabilidade (RN-002/040/041).
  - Críticos de dependência: `fast-jwt`, `next`, `@sentry/nextjs`, `proxy-addr`.
  - A correção de medição na API viola RN-003.
- **Verificado:** API com 16 testes passando; `tsc` OK em api, web, shared, validators e demo; Railway
  responde 404 em `/health` (fora do ar); nenhum segredo versionado.
- **Recomendação:** começar pelo Módulo 1 (Infra). Ordem: commits organizados → Supabase local →
  Fastify 5 + `@fastify/jwt` 10 + `JWT_SECRET` obrigatório + correção do vazamento, com testes de
  integração.
- **Decisões pendentes da usuária:** seção 6 do plano (trial 7 ou 14 dias, escopo do engenheiro,
  staging, forma dos commits, branches antigas).

## Sessão 2026-12-04 a 2026-12-07: mobile no Samsung e migração para o SDK 58
- **Auditoria (12-04):** o mobile tinha as 13 áreas de tela pedidas, com tsc, doctor e bundle OK.
  Achado principal: nada do mobile estava commitado (77 alterações pendentes).
- **"Something went wrong" no Expo Go:** a causa foi o `expo start` rodando sem login e sem terminal
  interativo. O CLI tentava assinar o manifesto e respondia HTTP 500. A correção é
  `npx expo start --offline`. Não era erro de código.
- **"Incompatible with this version of Expo Go":** o Expo Go da Play Store é SDK 58, e o app era 54.
  A usuária decidiu migrar o app.
- **Migração (12-07):** feita na branch `feat/mobile-sdk-58`, com backup em
  `~/Brain Master/backups-mobile/`. Passos 54 → 55 → 57 → 58.
  - Versões finais: expo 58.1.1, RN 0.88.1, React 19.3.0, expo-router 58.0.34, TS 6.0.3.
  - 7 arquivos alterados: `package.json`, `package-lock.json`, `app.json`, `tsconfig.json`, `Campos.tsx`,
    `(tabs)/_layout.tsx` e `(tabs)/medicoes.tsx`. Nenhuma tela, visual ou regra mudou.
  - Detalhes e tabela de versões: `codigo/apps/mobile/README.md` ("Migração para o SDK 58").
  - Verificado: tsc, doctor 20/20, `install --check` e export de Android e iOS.
  - **Não verificado:** o app aberto em aparelho (o emulador travou no boot).
- **Como abrir no Samsung:** em `codigo/apps/mobile`, com o Node 22, rodar
  `npx expo start --clear --offline` e ler o QR `exp://192.168.15.6:8081` pelo Expo Go 58.
- **Sem commit:** a usuária autoriza depois de revisar o diff.

## Fase / Entrega atual
**Entrega 1 — Interface (100% visual): CONCLUÍDA** na branch `feat/interface-demo` (commits 480714a e e813f1c, sem push).
Demo publicada na Vercel para o cliente e app mobile de demonstração pronto (ver abaixo).

> ⚠️ **Esta versão é demonstrativa.** Interface e interações completas, mas **sem integração real com
> backend, autenticação e segurança**. Todos os dados vêm de um repositório de demonstração no navegador
> (sessionStorage). Login, seletor de perfil, pagamentos e assinatura são simulados. Ver ADR-005.

Sessão anterior (2026-08-04, infra/Railway fora do ar) resumida em `sessoes/historico.md`.
O bloqueio de infra continua valendo para a Entrega 2 (ver "Próxima ação").

---

## App mobile retomado (2026-11-30) · ADR-006
- `codigo/apps/mobile` (Expo SDK 54, RN 0.81, Expo Router 6) **reescrito por dentro**, sem criar outro app.
  Não abria antes: o workspace forçava React 18 e o RN 0.81 exige React 19. Agora o mobile tem
  instalação própria (fora dos `workspaces`), com `package-lock.json` próprio.
- Regras, base fictícia, tipos e formatação foram movidos de `apps/web/src/data` e `src/lib` para
  `codigo/packages/demo` (`@brain-master/demo`). Web e mobile usam o mesmo código; o web manteve os
  caminhos de import com reexportações.
- **Telas:**
  - Login e cadastro simulados.
  - Início de cada um dos 5 perfis.
  - Obras, funcionários e serviços.
  - Medições, com a cadeia de correções.
  - Nova medição.
  - Aprovações, inclusive em lote.
  - Financeiro e folha.
  - Pagamentos com confirmação.
  - Fechamento em 3 etapas e histórico.
  - Relatórios com compartilhamento.
  - Assinatura e planos.
  - Usuários, notificações, perfil e configurações.
  - Materiais (prévia da Fase 2).
- Abas por perfil; o seletor de perfil é só da demo; dados guardados no aparelho (AsyncStorage).
- Preparado para a Entrega 2:
  - `lib/api.ts` fala só com a API, nunca com o Supabase direto.
  - O JWT fica no Keychain/Keystore (`lib/token-seguro.ts`).
  - `data/index.ts` é o ponto único de troca do repositório.
- EAS: `eas.json` com perfis development, preview (APK), preview-simulator e production;
  `app.json` com `projectId` bd39f964-d013-4f57-ae7e-4172b4220fef, slug `brain-master` e bundle
  `com.brainmaster.obras`. **Falta a usuária rodar `eas login` + `eas init`** (exige a conta dela).
- **Verificação:**
  - Mobile: `tsc` OK, expo-doctor 18/18, `expo export` de Android e iOS OK, nenhum segredo no bundle.
  - Web: tsc, lint e build OK depois da mudança para o pacote.
  - Testes no emulador Android pelo Expo Go:
    - 5 perfis e aprovação.
    - Correção (cadeia preservada) e fechamento quinzenal (FCH gerado).
    - Pagamento com confirmação.
    - Medição do engenheiro pendente.
    - Persistência depois de reabrir o app.
  - **iOS não verificado:** não há Xcode nesta máquina.
- Bugs achados no Android e corrigidos:
  - O teclado cobria as folhas inferiores (edge-to-edge).
  - A barra de abas ficava sob a barra de gestos.
  - Indicadores com larguras desiguais.
  - Rótulos espremidos em listas de pares.
  - Abas truncadas no detalhe da obra.
  - Plurais errados.
  - Horários de hoje no futuro na base fictícia.
- Prints: `docs/prints-mobile/` (15 imagens do emulador Android).
- Como rodar: `codigo/apps/mobile/README.md`.

## Demo comercial publicada (2026-11-30)
- **URL pública:** https://brain-master-demo-hazel.vercel.app (abre direto na escolha de perfil)
- Projeto Vercel **separado** `brain-master-demo` (time zion-edc), root `apps/web`, Node 22.x,
  **nenhuma variável de ambiente** (não conhece API, Supabase, Stripe nem Sentry). O projeto
  `brain-master` antigo (outra conta) não foi tocado.
- Deploy pelo CLI a partir de `codigo/` (`vercel deploy --prod`). `codigo/.vercelignore` impede o envio
  de qualquer `.env` (o CLI não ignora `.env` por padrão).
- Proteção SSO do projeto mantida: o domínio automático `-hazel` é público; aliases manuais ficam
  atrás do login da Vercel (por isso não há alias personalizado).
- Ajustes para a demo: `/` redireciona para `/login` (a landing antiga, roxa e com preço errado, saiu;
  a comercial é o site institucional), escolha de perfil no topo do login, `noindex`, singular/plural
  nas contagens (`contagem()` em `lib/format.ts`), grades com `grid-cols-1` e fieldsets `min-w-0`
  (rolagem horizontal no celular em /obras e /fechamento).
- Validado na URL publicada: 5 perfis, 157 páginas percorridas por links, 0 erros de console; fluxos
  aprovar, rejeitar, corrigir (#1394 → #1417), fechamento (FCH gerado) e pagamento com confirmação.
- Para atualizar a demo: `cd codigo && vercel deploy --prod --yes --scope zion-edc`

## O que foi feito

### Arquitetura do frontend (ADR-005 em `decisoes/arquitetura.md`)
- `codigo/apps/web/src/data/`: `types.ts` (campos **propostos** marcados), `rules.ts` (regras puras
  RN-001..RN-041), `seed.ts` (base fictícia determinística e coerente: totais derivados das medições),
  `demo-db.ts` (sessionStorage), `demo-repository.ts` (operações + checagem de perfil espelhando a API),
  `hooks.ts` (React Query), `index.ts` (**ponto único de troca**: `repo = demoRepository`)
- `src/lib/api.ts` e `src/types/*` **mantidos** para a Entrega 2; middleware `bm_token` **inalterado**

### Design system (`codigo/apps/web/docs/design-system.md`)
- Marca unificada com a landing (Sprint 27): zinc + laranja `#f97316`, DM Sans + Syne nos títulos
- Contraste calculado antes do CSS; paleta de gráficos validada (CVD) pelo script do skill de dataviz
- Componentes: Button, Badge, Card, Field/Input/Select/Textarea, Dialog/Sheet, Menu, Tabs/NavTabs,
  DataTable (tabela no desktop, cartões no celular), Stat, Skeleton, EmptyState, Progress, Segmented,
  SearchInput, Pagination, Tooltip, Avatar, gráficos (Recharts)
- Shell: sidebar escura por perfil, topbar com busca global (Ctrl/⌘ K), notificações, menu do usuário,
  seletor de perfil demo; celular com navegação inferior

### Telas (46 rotas no build)
Login, cadastro, onboarding (6 passos) · Painel do gestor · Obras (lista cartões/tabela, nova, editar,
visão geral, equipe, serviços, medições, pagamentos) · Funcionários (lista, novo, perfil com abas) ·
Serviços (catálogo, detalhe com histórico de preços) · Medições (lista com filtros, nova, detalhe com
cadeia de correções e histórico) · Aprovações (fila + revisão + lote + histórico) · Financeiro (painel,
folha, pagamentos) · Fechamento (assistente 3 etapas, histórico, relatório imprimível) · Relatórios
(5 tipos + impressão) · Assinatura (estados, planos, faturas) · Materiais (prévia Fase 2, só leitura) ·
Usuários e acessos · Início do engenheiro · Minha produção (+ medições, pagamentos) · Perfil · Configurações

### Removido (código morto, substituído)
`components/Sidebar.tsx`, `LoadingSpinner.tsx`, `ui/input.tsx`, `ui/label.tsx`, `ui/spinner.tsx`.
Rotas antigas `obras/[id]/dashboard` e `obras/[id]/pagamentos/calcular` viraram redirecionamentos.

### Dependências adicionadas (web)
`@radix-ui/react-dialog`, `react-dropdown-menu`, `react-tabs`, `react-tooltip`, `sonner`.

## Evidência de verificação
- `tsc --noEmit` web ✅ · `turbo type-check` 5/5 ✅ · `next lint` ✅ 0 warnings · `next build` ✅ 46 rotas
- Varredura no navegador: **63 rotas × 5 perfis, 0 erros de console**; bloqueios por perfil corretos
- Fluxos testados no navegador: correção (motivo obrigatório, original preservada como corrigida, nova
  substituta com preço antigo, histórico), aprovação/rejeição, nova medição do engenheiro (pendente),
  fechamento completo, pagamento com confirmação obrigatória, medição fechada sem "Corrigir",
  cadastro de obra e funcionário, redirecionamento legado
- Prints: `docs/prints-entrega-1/` (37 imagens: desktop, tablet 820px, celular 390px, 5 perfis)
- Bugs achados e corrigidos pelos testes: modal fora da tela (animação × translate) e `id: undefined`
  sobrescrevendo o id gerado no cadastro

## Achados para a Entrega 2 (não corrigidos — fora do escopo frontend)
1. 🔴 **API `corrigirMedicao` viola RN-003/RN-004/RN-001**: sobrescreve a medição original, marca como
   `corrigida` (logo sai do pagamento) e recalcula com o preço **atual**. A interface implementa a regra
   documentada (nova medição substituta). Precisa de `substitui_id`/`substituida_por_id` no banco.
2. 🟠 **Trial**: API `TRIAL_DAYS = 7`; `contexto/produto.md` e landing dizem 14 dias. Decidir.
3. Campos propostos sem tabela/coluna: histórico de preço por serviço, registro de fechamento,
   periodicidade por obra, avanço físico, ajuste de período para correções de valores já fechados.

## Próxima ação
1. Usuária revisa os prints / navega localmente → rodada de refinamento visual tela por tela
2. Com aprovação: push da `feat/interface-demo` + PR (não fazer push sem autorização)
3. Entrega 2: restabelecer API (Sprint 29.1), criar `api-repository.ts` com as assinaturas do
   `demoRepository`, migrations dos campos propostos, corrigir o achado 1

## Como rodar
```bash
cd ~/"Brain Master"/ObrasApp/codigo/apps/web
npm run dev            # http://localhost:3000 → /login → "Explorar a demonstração"
```

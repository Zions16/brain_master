# Decisões de Arquitetura — ObrasApp

## Como usar este arquivo
Registre aqui cada decisão técnica importante:
o quê foi decidido, por quê, quais alternativas foram consideradas.

---

## Formato de ADR (Architecture Decision Record)

### ADR-001 — [Título da decisão]
**Data:** YYYY-MM-DD
**Status:** Proposto / Aceito / Substituído

**Contexto:**
[Qual problema ou necessidade motivou esta decisão]

**Decisão:**
[O que foi decidido]

**Alternativas consideradas:**
- Opção A: [descrição] — descartada porque [motivo]
- Opção B: [descrição] — descartada porque [motivo]

**Consequências:**
- Positivas: [o que melhora]
- Negativas / Trade-offs: [o que piora ou complica]

**Revisão em:** [data ou condição para rever a decisão]

---

## Decisões registradas

---

### ADR-001 — Stack tecnológica do MVP
**Data:** 2026-04-08
**Status:** Aceito

**Contexto:**
ObrasApp é um SaaS B2B com três superfícies: app mobile para campo (engenheiro e funcionário),
dashboard web para gestor e API backend. O time é pequeno e o MVP precisa ser entregue
com agilidade sem sacrificar qualidade e segurança.

**Decisão:**
- Mobile: React Native com Expo e TypeScript
- Web: Next.js 14 com TypeScript e Tailwind
- Backend: Node.js com Fastify e TypeScript
- Banco: PostgreSQL com Prisma ORM
- Monorepo: Turborepo com workspaces (apps/mobile, apps/web, apps/api, packages/shared)

**Alternativas consideradas:**
- Flutter — descartado porque o time tem mais familiaridade com JS/TS (React Native aproveita o mesmo ecossistema do Next.js)
- Python/FastAPI — descartado para manter TypeScript em toda a stack (tipos compartilhados via packages/shared)
- Express — descartado em favor do Fastify (melhor performance, TypeScript nativo, plugins oficiais de segurança)
- Supabase — avaliado como opção gerenciada, mas Railway + Prisma dá mais controle e portabilidade

**Consequências:**
- Positivas: TypeScript end-to-end permite compartilhar tipos entre mobile, web e API; Expo acelera o desenvolvimento mobile; Prisma simplifica migrations e type-safety no banco
- Trade-offs: Monorepo exige configuração inicial do Turborepo; React Native tem limitações de performance versus Flutter em animações complexas (não crítico para este produto)

**Revisão em:** Após 3 meses de desenvolvimento ou se surgir necessidade de performance crítica no mobile

---

### ADR-002 — Estrutura de monorepo
**Data:** 2026-04-08
**Status:** Aceito

**Contexto:**
Mobile, web e API compartilham tipos (entidades, DTOs, schemas Zod). Manter em repositórios
separados criaria duplicação de tipos e dessincronização entre frontend e backend.

**Decisão:**
Monorepo com Turborepo:
```
apps/mobile    → React Native (Expo)
apps/web       → Next.js
apps/api       → Fastify
packages/shared     → tipos TypeScript compartilhados
packages/validators → schemas Zod reutilizáveis
```

**Alternativas consideradas:**
- Repositórios separados — descartado por duplicação de tipos e complexidade de sincronização
- Nx — descartado por complexidade desnecessária no início; Turborepo é mais simples para o tamanho atual do projeto

**Consequências:**
- Positivas: tipo `Medicao` definido uma vez, usado em mobile, web e API; mudança de schema propaga automaticamente
- Trade-offs: CI/CD ligeiramente mais complexo (Turborepo resolve com pipeline de build)

---

### ADR-003 — Banco de dados: Supabase (substitui Prisma local)
**Data:** 2026-04-09
**Status:** Aceito — substitui decisão anterior de usar Prisma standalone

**Contexto:**
O schema Prisma documentado inicialmente pressupunha banco gerenciado localmente. Supabase oferece
PostgreSQL gerenciado + Auth + Storage + Realtime em um único serviço, reduzindo infraestrutura
para um MVP e acelerando o desenvolvimento.

**Decisão:**
- Banco: Supabase (PostgreSQL gerenciado)
- Auth: Supabase Auth (JWT emitido pelo Supabase, verificado via `supabase.auth.getUser()`)
- Storage: Supabase Storage (fotos de obras, comprovantes)
- Realtime: Supabase Realtime (alertas ao vivo, atualizações de medição)
- Migrations: SQL versionado em `supabase/migrations/`
- RLS: ativo em todas as tabelas (política padrão: DENY ALL)
- Backend usa `SERVICE_KEY` — cliente usa `ANON_KEY` + RLS

**Alternativas consideradas:**
- Prisma + Railway PostgreSQL — descartado por precisar gerenciar auth separado e mais infraestrutura no MVP
- PlanetScale — descartado por ser MySQL (schema diferente) e sem auth nativo
- Firebase — descartado por ser NoSQL (modelo relacional é necessário para medições e histórico auditável)

**Consequências:**
- Positivas: auth pronto, storage pronto, realtime pronto, sem servidor de banco para gerenciar
- Trade-offs: vendor lock-in no Supabase; mitigado pelo fato de ser PostgreSQL padrão — migração possível
- Atenção: RLS mal configurado é falha de segurança crítica (ver skill `supabase-rls`)

---

### ADR-004 — Web First: pausar o mobile e focar no produto web
**Data:** 2026-06-04 · **Status:** Aceito — em vigor

Altera o escopo do ADR-001 (três superfícies simultâneas): o mobile fica pausado em scaffold e o
web assume o fluxo completo, incluindo o registro de medição em campo.

→ **Documento completo:** `decisoes/estrategia-web-first.md`

---

### ADR-005 — Interface completa sobre um repositório de dados demonstrativo
**Data:** 2026-11-28 · **Status:** Aceito (vale para a Entrega 1)

**Contexto:**
A prioridade passou a ser entregar o produto visualmente completo antes de reconectar a infraestrutura
(API no Railway fora do ar desde jul/2026). A interface precisava ser navegável em todos os módulos,
com interações reais, sem criar um segundo aplicativo e sem tocar backend, banco, auth ou Stripe.

**Decisão:**
Todas as páginas do `apps/web` consomem dados por hooks React Query (`src/data/hooks.ts`) que chamam
um único objeto `repo` (`src/data/index.ts`). Na Entrega 1, `repo` é o `demoRepository`: base fictícia
gerada de forma determinística (`seed.ts`), guardada no `sessionStorage`, que aplica as regras de negócio
(RN-001 a RN-041) e as restrições de perfil. O seletor de perfil e o login são demonstrativos; o
middleware `bm_token` continua ativo e inalterado.

**Alternativas consideradas:**
- App de protótipo separado — descartada: o trabalho não seria reaproveitado.
- Adaptador axios interceptando as rotas `/api/v1/*` — descartada: metade das telas novas usa dados que a
  API ainda não expõe; o adaptador inventaria contratos de forma implícita e difícil de revisar.

**Consequências:**
- Positivas: Entrega 2 troca uma linha (`repo = apiRepository`) e implementa as mesmas assinaturas;
  as regras ficam em `rules.ts` (funções puras), reaproveitáveis em testes.
- Trade-offs: até lá, nada persiste fora do navegador e a restrição por perfil é só de interface.
- Campos marcados como **proposto** em `src/data/types.ts` (histórico de preço, `substitui_id`,
  registro de fechamento, periodicidade por obra, avanço físico) não existem no banco: precisam de
  migration na Entrega 2.

**Revisão em:** início da Entrega 2 (backend e dados).

---

### ADR-006 — Mobile retomado sobre a mesma camada de demonstração do web
**Data:** 2026-11-30 · **Status:** Aceito (Entrega 1 do mobile)

**Contexto:**
A usuária pediu para retomar o app mobile (pausado pelo ADR-004) e entregá-lo navegável para
demonstração, com os 5 perfis, sem backend. O `apps/mobile` existente era só um scaffold
(login + tela vazia) e **não abria**: o `package.json` raiz força `react@18.3.1` em todo o workspace
(exigência do Next 14), enquanto o React Native 0.81 do Expo SDK 54 exige React 19.1.

**Decisão:**
1. **Mesmo app, sem recriar:** `codigo/apps/mobile` (Expo SDK 54 + Expo Router 6) foi reescrito por dentro.
2. **Instalação própria:** `apps/mobile` saiu dos `workspaces` npm (`apps/web`, `apps/api`, `packages/*`)
   e tem `package-lock.json` próprio. Assim o mobile usa React 19 e o web continua no React 18.
3. **Regras sem duplicação:** tipos, regras (RN-001…), base fictícia, formatação e o repositório de
   demonstração saíram de `apps/web/src/data` e `src/lib` para o pacote `packages/demo`
   (`@brain-master/demo`), consumido pelo web (workspace + `transpilePackages`) e pelo mobile
   (`file:../../packages/demo` + `metro.config.js` com `watchFolders`). O web manteve os mesmos
   caminhos de import por meio de reexportações.
4. **Injeção de dependências da demo:** o pacote não conhece navegador nem React Native. Cada app
   injeta onde guardar a base (`definirArmazenamentoDemo`: web = sessionStorage, mobile = AsyncStorage
   pré-carregado em memória) e quem está na sessão (`definirSessaoDemo`).
5. **Entrega 2:** o app fala **só com a API** (`lib/api.ts`, JWT no Keychain/Keystore via
   `expo-secure-store` em `lib/token-seguro.ts`). O cliente Supabase direto foi removido do mobile:
   autorização por empresa/obra/perfil fica na API e na RLS.

**Alternativas consideradas:**
- `create-expo-app` novo — descartada: criaria um segundo app e perderia o vínculo com o monorepo.
- Subir o web para React 19 — descartada: exige Next 15 e mexe no web que está em demonstração comercial.
- Copiar `src/data` para o mobile — descartada: duplicaria as regras de negócio.

**Consequências:**
- Positivas: uma única implementação das regras demonstrativas para web e mobile; o mobile builda
  sozinho no EAS (`apps/mobile` + `packages/demo`).
- Trade-offs: `turbo` não orquestra mais o mobile (rodar `npm` dentro de `apps/mobile`);
  `packages/demo` importa só **tipos** de `@brain-master/shared` (sem dependência em tempo de execução).
- As regras em `packages/demo` são demonstrativas: na Entrega 2 a fonte da verdade é a API.

**Revisão em:** início da Entrega 2 (conexão com a API).

---

### ADR-007 — Contrato, matriz de permissões e modo de dados separados
**Data:** 2026-12-07 · **Status:** Aceito (Sprint 1)

**Contexto:** o contrato de dados era `typeof demoRepository` (o que a demo faz, incluindo controles só da
demo); havia três fontes de permissão (rotas da API, menus do web, menus do mobile); e a API não aplicava
RN-031/RN-032 nem isolava a fila de aprovação (S1).

**Decisão:**
1. `packages/contracts`: `interface Repository` explícita (44 operações) + `DemoControls` separado; tipos de
   domínio; formato único de erro `{ statusCode, code, message }`. O `demoRepository` declara
   `satisfies RepositorioApp` (o compilador garante que a demo cumpre o contrato).
2. `packages/permissoes`: matriz perfil × ação → escopo (`empresa`, `obras_vinculadas`, `proprio`). A API usa
   `exigir(acao)` em toda rota e confere o escopo no banco (`lib/acesso.ts`); as interfaces vão usar a mesma
   matriz para menus (nunca como segurança).
3. `packages/api-client`: cliente `fetch` compartilhado (timeout, indisponibilidade, `ApiError`, renovação).
4. Modo de dados no BUILD (`NEXT_PUBLIC_DATA_MODE` / `EXPO_PUBLIC_DATA_MODE`): a troca de `fonte.ts` por
   `fonte.api.ts` é feita na resolução de módulos (webpack / Metro), então o modo `api` não carrega a base
   fictícia. A base e o repositório da demo saíram do barrel para `@brain-master/demo/fonte`.

**Consequências:** integração módulo a módulo substituindo `NAO_IMPLEMENTADO` no `criarRepositorioApi`;
qualquer mudança de permissão passa pela matriz + testes de integração.

---

### ADR-008 — Códigos de acesso com hash e sessões revogáveis
**Data:** 2026-12-07 · **Status:** Aceito (Sprint 1)

**Contexto:** FUN/ENG entravam com 5 caracteres de `Math.random` guardados em texto puro, como único fator,
recebendo JWT de 7 dias sem revogação; o e-mail interno do engenheiro continha o código.

**Decisão:** 8 caracteres de alfabeto sem ambiguidade (`crypto.randomInt`); no banco só
`HMAC-SHA256(CODIGO_ACESSO_SEGREDO, código)` — HMAC (e não bcrypt) porque o login busca pelo código; o
segredo fica fora do banco. Cada login cria uma linha em `sessao`; o JWT (1 h, HS256, iss/aud fixos) leva o
`sid` e a API confere a sessão a cada requisição. Refresh `<sid>.<segredo>` com rotação; reuso revoga a
sessão. 5 falhas em 15 min por IP bloqueiam (tabela `tentativa_acesso`, IP só como HMAC).

**Alternativas:** bcrypt/argon2 (inviável para busca por código); manter JWT longo sem sessão (sem revogação).

**Consequências:** uma consulta extra por requisição para tokens de código; ao aplicar em produção os códigos
atuais deixam de valer (gestor regenera); `TRUST_PROXY` precisa estar certo no hosting.

---

### ADR-009 — Supabase local, staging separado e imutabilidade no banco
**Data:** 2026-12-07 · **Status:** Aceito (Sprint 1)

**Decisão:** desenvolvimento e testes no Supabase local (CLI + Docker) com seed determinístico só de dados
fictícios; staging em projeto separado (ver `docs/STAGING_SUPABASE.md`); migrations com versões únicas
de 14 dígitos (as antigas foram renomeadas e `obra_vinculada` antecipada, sem mudar conteúdo). RN-002,
RN-040 e RN-041 passam a ser garantidas por triggers, que valem também para a service_role.

---

### ADR-010 — Autenticação: a API emite todos os tokens
**Data:** 2026-12-09 · **Status:** Aceito (Sprint 2) · **Substitui** o uso de tokens do Supabase Auth pelos clientes

**Contexto:** havia dois mecanismos — e-mail/senha devolvia o JWT do Supabase Auth; códigos FUN/ENG
usavam JWT próprio com sessão revogável (ADR-008). Dois emissores, duas validações e duas formas de revogar.
Além disso, autenticar pelo GoTrue a partir do servidor faria todos os logins saírem do mesmo IP, e o GoTrue
limita sign-in por IP (30 a cada 5 min), o que travaria a API.

**Decisão:**
| Pergunta | Resposta |
|---|---|
| Quem autentica | A API. Senha conferida no banco por `bm_verificar_senha` (bcrypt do `auth.users`, tempo igual para e-mail inexistente); código FUN/ENG por HMAC (ADR-008). O GoTrue é usado só como admin (criar conta, trocar senha). |
| Quem emite tokens | Só a API: JWT HS256 de 1 h (`iss`/`aud` fixos) com `sid` + refresh `<sid>.<segredo>`. Token do Supabase não é aceito. |
| Validação | `autenticar`: assinatura, emissor, audiência, expiração + sessão ativa + conta ativa + empresa ativa, numa consulta. O perfil vem do banco a cada requisição. |
| Renovação | `POST /auth/sessao/renovar` (alias `/auth/refresh`): rotação; reuso de refresh antigo revoga a sessão. |
| Revogação | logout, encerrar todas, troca de senha, mudança de perfil, desativação de conta, regenerar/revogar código, empresa suspensa. |
| Perfis e permissões | `GET /auth/eu` com as ações da matriz (`@brain-master/permissoes`). |
| Isolamento | A empresa vem SÓ da sessão; campos de empresa enviados pelo cliente são descartados (zod). RLS corrigida como segunda linha. |
| Contas novas | Cadastro público (empresa + gestor responsável) e convites para GESTOR/FINANCEIRO/COMPRAS. ENGENHEIRO e FUNCIONARIO continuam por código (sem mecanismo paralelo). Cadastro público direto no GoTrue desligado. |
| Web | BFF no Next (route handlers): tokens só em cookies httpOnly + SameSite=Lax (+ Secure); Origin obrigatório nos POST (CSRF); o navegador nunca vê token. |
| Mobile | `criarGestorSessao` (api-client): refresh no SecureStore, access em memória. |
| IP do cliente | O BFF repassa o IP do navegador (`x-bm-ip-cliente`) autenticado por `BFF_SEGREDO`; sem o segredo o cabeçalho é ignorado. |

**Alternativas:** manter o token do Supabase para e-mail (dois mecanismos; rate limit do GoTrue por IP);
signInWithPassword + signOut a cada login (mesmo limite por IP e sessões órfãs no GoTrue); cookies não-httpOnly
no web (tokens expostos a XSS).

**Consequências:** uma consulta ao banco por requisição autenticada (sessão + conta + empresa); trocar o
`JWT_SECRET` derruba todas as sessões (aceitável); a confirmação de e-mail e o MFA do GoTrue não são usados
(avaliar MFA no futuro); em staging/produção é preciso desligar o cadastro público no painel do Supabase.

---

### ADR-011 — Central de Importação: extração, revisão humana e gravação pelo domínio
**Data:** 2026-12-10 · **Status:** Aceito (D1, D4, D5, D8 aprovadas em 2026-12-10; B1 implementada) · Detalhes: `docs/CENTRAL_IMPORTACAO_PROPOSTAS.md`

**Contexto:** o cliente quer importar planilhas (boletins de medição, contratos) e documentos fiscais já usados
por ele. Os documentos reais têm fórmulas com erros (saldo subestimado em R$ 12.028,67 na planilha BM Tech Norte),
dados ausentes (obra, contratante) e uma NFS-e que não corresponde à planilha. Os destinos (contrato, boletim,
NF) ainda não existem no banco.

**Decisão:**
- Pipeline em etapas: detector de formato → parser por formato → `DocumentoExtraido` (modelo canônico com origem
  célula/página de cada valor) → classificador → mapeador → validação/recálculo → revisão → gravação.
- Parsers e classificador num pacote puro (`packages/importacao`), sem rede e sem banco; novos formatos entram
  como novos parsers.
- **Nada é gravado no domínio sem aprovação explícita**; valores financeiros exigem confirmação própria.
- Fórmulas da origem nunca são regra: o sistema recalcula e mostra a divergência.
- A gravação usa os **mesmos serviços de domínio** da interface, numa transação; todo registro guarda
  `importacao_id` e a origem.
- Duplicidade por SHA-256 do arquivo + chaves de negócio (chave da NF, contrato+item+local, nº do boletim).
- Classificação determinística no MVP; IA só sobre rótulos (nunca valores), opcional por empresa.
- Arquivos em bucket privado com prefixo `<empresa_id>/`; fila de jobs em tabela do Postgres no MVP.

**Alternativas:** gravar direto nas tabelas a partir do parser (pula validações e triggers do domínio);
IA lendo o documento inteiro (envia dados de clientes a terceiros e pode inventar valores); importar as
fórmulas do Excel (propagaria os erros encontrados).

**Precisão (revisada em 2026-12-10):** preço `numeric(20,10)`, quantidade `numeric(18,6)`, dinheiro
`numeric(16,2)`; valor da linha arredondado uma vez (meio para longe do zero), totais = soma das linhas;
diferença de total por arredondamento da origem vira alerta, nunca ajuste silencioso.

**Núcleo contratual (2026-12-10):** migration `20261210000000_nucleo_contratual.sql` — FKs compostas por
empresa, RN-050..056 por trigger (valem para a service_role), histórico append-only, RLS só leitura para
GESTOR/FINANCEIRO. API guarda a análise em revisão; gravação no domínio só após aprovação humana.
Detalhes: `docs/NUCLEO_CONTRATUAL.md`.

**Implementação (B1):** leitor de .xlsx próprio (ZIP em memória + `saxes`), sem ExcelJS: a árvore dele traz
`unzipper` (zip slip, alto) e `uuid` (moderado), inaceitável para arquivos de terceiros.

**Consequências:** exige criar antes o núcleo contratual (cliente, contrato, local, item, boletim, documento
fiscal); a revisão humana torna a importação mais lenta, mas auditável.

---

### ADR-012 — Propostas em Excel geradas editando o pacote original do modelo
**Data:** 2026-12-10 · **Status:** Proposto (aguarda aprovação)

**Contexto:** a proposta gerada precisa ter aparência praticamente igual ao modelo do cliente. Teste de ida e
volta com ExcelJS 4 na planilha real: logotipo, mesclas, comentários e impressão mantidos; **as 11 formas
perdidas** (linhas de assinatura, caixas de data, PARCIAL/FINAL) e a validação de dados duplicada.

**Decisão:** o gerador copia o `.xlsx` original e reescreve **só** o XML das células mapeadas (valores e
cache das fórmulas calculado pelo sistema, com recálculo ao abrir); todas as outras partes do pacote ficam
byte a byte iguais. Primeira versão com área de itens de linhas fixas; se a proposta não couber, a exportação
avisa antes. PDF idêntico via LibreOffice headless em worker isolado (sem rede); alternativa barata é PDF
com layout próprio do Brain Master.

**Alternativas:** ExcelJS/SheetJS abrir-e-salvar (perde formas; SheetJS community não grava estilos);
openpyxl em Python (também descarta formas e exigiria outro runtime); gerar do zero (não fica igual ao modelo).

**Consequências:** inserir linhas exigirá deslocar mesclas, fórmulas, desenhos e validações (etapa futura,
testada por modelo); só `.xlsx` serve como modelo (`.xls` e `.numbers` apenas para leitura de valores).

### ADR-013 — Escrita só pela API e identidade do pagamento pelas medições
**Data:** 2026-12-10 · **Status:** Implementado local (aguarda aprovação para commit)

**Contexto:** a auditoria das 14 falhas provou (banco local) que um GESTOR autenticado no Supabase
gravava medição com valor livre e alterava valores sem histórico, por políticas de escrita herdadas do
desenho em que o cliente falava direto com o banco. Também era possível pagar o mesmo trabalho duas
vezes (períodos sobrepostos) e criar pagamentos equivalentes em requisições simultâneas.

**Decisão:**
1. Web e mobile não escrevem no Supabase (verificado: nenhum cliente Supabase em `apps/web/src` e
   `apps/mobile`). Toda escrita de `anon`/`authenticated` é revogada, inclusive nas tabelas futuras
   (default privileges); políticas de escrita apagadas; leitura sob RLS mantida.
2. A identidade de um pagamento é o conjunto de medições que ele quita (`pagamento_medicao`, índice
   único parcial). Proteção no banco, não só na API: índice único + funções transacionais com
   `pg_advisory_xact_lock` por (obra, funcionário) + `FOR UPDATE` na realização.

**Alternativas:** `EXCLUDE USING gist` sobre `daterange` por funcionário/obra — bloquearia pagamento
legítimo por etapas (medição aprovada depois, dentro de um período já pago) e não impediria relançar
uma medição paga; chave de idempotência por requisição — exigiria repassar cabeçalho pelo BFF e não
cobre períodos diferentes que levam a mesma medição.

**Consequências:** service_role continua sem barreira de negócio no banco além dos gatilhos: a API
segue responsável pela autorização. Pagamentos antigos são vinculados na migration (realizados
primeiro); um pendente antigo que só tinha medições já pagas não pode mais ser realizado — por isso a
auditoria somente leitura `supabase/auditoria/` deve rodar em produção antes (D4).

**Complemento 2026-12-11 (decisões D1–D4 aprovadas):**
- D1: correção de medição = nova versão (`substitui_id`) que exige aprovação; a original fica
  `corrigida` e imutável. Garantia de que as duas versões nunca são pagas juntas está no banco
  (estados finais + uma versão seguinte + vínculo só com medição ativa), não só na API.
- D2: políticas de `obra`/`obra_usuario` via funções `SECURITY DEFINER` mínimas (booleano, identidade
  de `auth.uid()`, search_path fixo). Alternativa descartada: liberar SELECT amplo.
- D3: recusa por medição já vinculada sempre 409 `MEDICOES_JA_PAGAS`; a checagem separada de
  "pendente com o mesmo período" (409 `CONFLITO`) saiu — o banco é a única regra. Novo código
  `MEDICAO_SUBSTITUIDA` (409) para corrigir/cancelar versão antiga.
- D4: auditoria somente leitura dos pendentes, sem alteração; execução em produção só com
  autorização.

### ADR-014 — Decisões financeiras: uma fonte de cálculo, competência e nada estimado
**Data:** 2026-12-14 · **Status:** Implementado no modo demo; vale para a rota da API

**Contexto:** o módulo financeiro gerencial (Entregas 1, A, B e C) mostra o mesmo dinheiro em várias
telas: painel do gestor, painel financeiro, relatório, análise (resultado, receitas, custos, despesas,
pagamentos, obras) e rentabilidade por funcionário. Com cálculos espalhados, dois números diferentes
para a mesma coisa destroem a confiança no produto. Faltam também dados que o cliente espera ver
(impostos, orçamento, vencimento de pagamento de produção).

**Decisão:**
1. **Uma fonte de cálculo.** Os números vêm de funções puras (`calcularAnaliseFinanceira`,
   `calcularRentabilidadeProducao`) que recebem só os dados da empresa da sessão. Gráficos e tabelas
   leem a mesma resposta; as visões só reorganizam e conferem (`confere`). Na integração, essas
   funções saem de `packages/demo` para um pacote de cálculo usado **pela API**; painel, folha e
   relatório passam a usar o mesmo módulo.
2. **Centavos inteiros** para dinheiro, 6 casas para quantidade, 10 para preço; rateios distribuem o
   resto centavo a centavo para a soma fechar.
3. **Competência para custo e despesa, caixa para pagamento.** Custo incorrido nasce na data da
   produção; despesa na competência; pagamento realizado na data do pagamento. Pagamento nunca é
   somado ao custo (RN-065, RN-070).
4. **Resultado antes dos impostos.** Nenhuma alíquota é estimada; `impostos = null` até existir
   lançamento (RN-066).
5. **Sem dado, sem número.** Orçamento ausente → estado vazio; vencimento ausente → "não informado";
   encargos ausentes → "não informado". Nunca preencher com estimativa.
6. **Permissão no servidor.** Só GESTOR e FINANCEIRO veem valores financeiros e custo por pessoa; na
   demo a regra está no repositório, na API ficará na rota (P1-1 da auditoria).

**Alternativas:** calcular no banco (views/funções SQL) — descartada por ora: as regras de rateio e
comparação de períodos ficam mais testáveis em TypeScript puro, e o banco continua protegendo
integridade (imutabilidade, pagamentos sem duplicidade). Estimar impostos por regime tributário —
descartada: número errado com aparência de certo.

**Consequências:** a rota da API depende de tabelas novas (custos diretos, despesas, faturamento e
recebimento). Enquanto não existirem, a análise só roda na demonstração. A reconciliação entre telas
é verificada por teste (`packages/demo/test/reconciliacao.test.ts`).

---

## Decisões de produto registradas na Sprint 1 (2026-12-07)

| Tema | Decisão |
|---|---|
| Trial | **14 dias**; a API é a fonte da verdade e interface e API usarão o mesmo período (aplicar no módulo de billing; hoje `TRIAL_DAYS = 7` no checkout) |
| Engenheiro | Vê somente funcionários alocados nas obras vinculadas a ele (implementado na API) |
| Funcionário | Vê somente os próprios registros (implementado na API) |
| Empresas | Isolamento obrigatório (implementado e testado) |
| Hosting da API | **Pendente**: comparação em `docs/HOSTING_API_COMPARACAO.md`; depende da região do Supabase |
| Staging | Projeto Supabase separado da produção, só dados fictícios (preparado, não criado) |
| Web e mobile | Continuam demonstrativos; integração das telas só depois de infraestrutura e segurança |
| Cadastro público no GoTrue | Desligado (contas criadas só pela API) — aplicar também no painel do staging/produção |

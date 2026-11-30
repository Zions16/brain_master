# Brain Master (ObrasApp) — Visão Geral

> **Para quem é este documento:** qualquer pessoa que chegue ao projeto sem nenhum contexto —
> um novo desenvolvedor, um sócio, um investidor, um cliente. Escrito em linguagem comum,
> sem jargão. Para o detalhe técnico, veja os documentos citados ao final.
>
> **Atualizado em:** 2026-08-04

---

## 1. Em uma frase

É um sistema (site) que um dono de obra usa para saber exatamente **quanto pagar a cada
trabalhador na sexta-feira**, com base no que cada um realmente produziu.

---

## 2. O problema do mundo real

Na construção civil, boa parte dos trabalhadores não recebe salário fixo — recebe **por produção**.
Exemplo: R$ 25 por metro quadrado de reboco. Se o João rebocou 40 m², ele recebe R$ 1.000.

Hoje esse controle é feito em **caderno, planilha e WhatsApp**. O resultado é sempre o mesmo:

- O dono não sabe ao certo quanto cada um produziu.
- Erro de conta vira briga e perda de confiança.
- Ninguém sabe se a obra está dando lucro ou prejuízo.
- Se alguém corrige um número no caderno, não sobra rastro de quem mudou nem por quê.

**A pergunta central que o produto responde:**
*"Quanto eu devo pagar ao João essa sexta-feira, com base no que ele produziu?"*

---

## 3. Como o sistema resolve

O conceito central é a **medição** — o coração do produto:

> **Medição** = o registro de que *um funcionário* executou *um serviço*, numa *quantidade*
> específica, num *dia*.
> Ex: "João — reboco de parede — 40 m² — 04/08".

O sistema faz a conta sozinho:

```
Medição registrada       →  40 m²
Preço do serviço         ×  R$ 25/m²
──────────────────────────────────────
Valor que o João ganhou  =  R$ 1.000
```

No fim do período (semanal, quinzenal ou mensal), o sistema **soma todas as medições de cada
funcionário** e entrega a folha de pagamento pronta. O que levava horas de planilha passa a
levar minutos.

O diferencial do produto: a medição é tratada como **evento central e auditável**, não como um
simples cadastro de tarefa.

---

## 4. A regra mais importante de todas

**Uma medição nunca pode ser apagada.**

Se um número foi lançado errado, ninguém deleta. O sistema exige:

1. Marcar a medição original como **"corrigida"** — ela continua visível.
2. Criar uma nova medição com o valor certo.
3. **Escrever o motivo da correção** — obrigatório, mínimo 10 caracteres.
4. Gravar tudo num histórico que **não pode ser alterado nem apagado por ninguém** — nem pelo
   administrador do sistema.

**Por que isso importa tanto:** é dinheiro de trabalhador. Se o pedreiro pode ver que o número dele
mudou, quem mudou e por qual motivo, ele confia no sistema. Sem isso, o produto não vale nada no
canteiro de obra.

> *"A confiança do gestor e do funcionário no sistema é o produto real."*
> — `AGENTE_BRAIN_MASTER.md`

Outras regras da mesma família:

- Pagamento marcado como "realizado" **nunca é revertido** — ajustes vão para o período seguinte.
- Se o preço de um serviço mudar hoje, **medições antigas não são recalculadas**. Vale o preço do
  dia em que o trabalho foi feito.

Regras completas: `regras/negocio.md`

---

## 5. Quem usa (5 perfis)

Cada um vê **apenas o que lhe diz respeito**:

| Perfil | Quem é | O que vê |
|---|---|---|
| **GESTOR** | Dono / empreiteiro | Tudo: todas as obras, custos, pagamentos, lucro |
| **ENGENHEIRO** | Supervisor de campo | Só as obras dele; registra medições (ficam pendentes de aprovação) |
| **FUNCIONÁRIO** | Pedreiro, servente | **Só a própria produção** e o próprio acumulado a receber |
| **COMPRAS** | Almoxarifado | Só materiais e pedidos — **nenhum valor de mão de obra** |
| **FINANCEIRO** | Secretaria | Lança pagamentos e valores devidos |

Ponto crítico: **um funcionário nunca vê o salário do outro**. Isso não é apenas uma regra escrita
no código — está travado no próprio banco de dados (RLS, *Row Level Security*). Mesmo que houvesse
uma falha no site, o banco recusaria entregar o dado.

*Histórico:* existiu uma falha exatamente aí — identificada como **DT-001**, em que a busca era
feita por *nome* em vez da identidade autenticada. Foi encontrada em auditoria e **corrigida em
junho de 2026**.

---

## 6. Modelo de negócio

- Cobrança **por obra ativa, por mês**: R$ 69 a R$ 99.
- **14 dias de teste grátis, sem cartão.**
- Cliente-alvo inicial: o empreiteiro pequeno, com 1 a 3 obras, que paga por produção.
- Pagamento processado pela **Stripe** — integração construída no Sprint 29.

---

## 7. Do que é feito

Três peças conversando entre si:

| Peça | O que é | Tecnologia | Onde roda |
|---|---|---|---|
| **Web** | O site que o cliente usa no navegador | Next.js + Tailwind | Vercel |
| **API** | O "cérebro" invisível: faz as contas e aplica as regras | Fastify + Node.js | Railway |
| **Banco** | Onde os dados ficam guardados | Supabase (PostgreSQL) | Supabase |

Tudo em **TypeScript**, num **monorepo Turborepo** (`codigo/`). Existe também um **app de celular**
(React Native/Expo) — iniciado e depois **pausado de propósito** (ver ADR-004).

**O que já existe no código:**

- **9 módulos de API**: auth, obras, funcionários, engenheiros, serviços, medições, pagamentos,
  relatórios, billing.
- **23 páginas web**: login, cadastro, obras, dashboard por obra, medições, cálculo de pagamento,
  fila de aprovações, fechamento, "minha produção" (tela do funcionário), telas de assinatura.
- **11 migrações de banco** em `supabase/migrations/`.

Detalhe: `contexto/stack.md` · `docs/modelo-banco.md` · `docs/api-rotas.md`

---

## 8. Onde o projeto está — a parte honesta

O plano original previa **12 meses e 20 sprints**. Na prática foram **29 sprints entre abril e
junho de 2026** — o desenvolvimento correu bem mais rápido que o cronograma no papel, e várias
etapas foram fundidas ou puladas.

### Pronto ✅

- Núcleo completo: obras, funcionários, serviços, medições, correção auditável, cálculo de
  pagamento, dashboards, relatório de fechamento, controle de permissões
- Landing page comercial
- Auditoria de segurança feita e falha de privacidade (DT-001) corrigida
- Cobrança por assinatura (Stripe) programada e integrada
- CI (verificação automática de qualidade a cada mudança) funcionando

### Não feito ❌

- **Testes automatizados** — adiados repetidamente para priorizar o lançamento.
  **É o maior risco silencioso do projeto:** hoje nada avisa se uma mudança quebrar o cálculo de
  pagamento.
- Todo o módulo de **materiais e estoque** (Fase 2 inteira)
- **Onboarding** — quem se cadastra hoje cai numa tela vazia sem orientação
- O app de celular

### ⚠️ Estado dos ambientes (verificado em 2026-08-04)

| Ambiente | Estado |
|---|---|
| **Site (Vercel)** | 🟢 No ar — responde e redireciona para o login |
| **API (Railway)** | 🔴 **FORA DO AR** — retorna "Application not found" |
| **Banco (Supabase)** | 🟡 Provavelmente pausado por inatividade (plano grátis) |
| **Código (GitHub)** | 🟢 Intacto, tudo commitado, nada perdido |

**Traduzindo:** a fachada da loja está aberta, mas não há ninguém lá dentro. Quem entra no site vê
a tela de login, mas **não consegue entrar** — o "cérebro" que valida a senha não existe mais
naquele endereço.

**A causa não é um bug — é financeira.** A sessão de 22/06 registrou *"Railway em TRIAL:
11 dias / $4.32"*. O período de teste venceu no início de julho e o serviço foi removido.
Nada foi perdido: o código está inteiro no GitHub e pode voltar ao ar.

### Dívida técnica em aberto 🔴

A biblioteca que valida os logins (`fast-jwt`, via `@fastify/jwt@8`) tem alertas de segurança
conhecidos. Já investigado a fundo: **não há correção simples** — exige migrar Fastify 4 → 5,
um trabalho de sprint inteira. O risco real nesta configuração foi avaliado como baixo
(HS256 com segredo estático) e a decisão de adiar foi consciente e registrada.

Detalhe: `tarefas/em-andamento.md` (Sprint 28.1)

---

## 9. Como o projeto é tocado

Além do código, o projeto mantém um **sistema de memória em arquivos de texto**:
`sessoes/`, `tarefas/`, `decisoes/`, `processo/`, `cronograma/`.

Toda sessão de trabalho termina anotando o que foi feito, o que ficou pendente e qual é o próximo
passo exato. É por isso que, mesmo após **6 semanas parado**, foi possível reconstruir o estado
completo do projeto em minutos, sem depender da memória de ninguém.

Ritual completo: `AGENTE_BRAIN_MASTER.md`

---

## 10. Próximos passos, em ordem

1. **Reativar o banco** — abrir o painel do Supabase (sai da pausa sozinho)
2. **Decidir e pagar a hospedagem da API** (~R$ 25–30/mês). Enquanto for plano grátis/trial, vai
   cair de novo — e derruba a cobrança junto
3. **Configurar as chaves da Stripe** e o webhook (passo pendente desde junho)
4. **Testar uma assinatura de ponta a ponta** com cartão de teste
5. Depois: onboarding, testes automatizados, migração Fastify 5

Os passos 1 e 2 dependem do dono do projeto — envolvem contas e pagamento.

---

## Onde ler mais

| Assunto | Arquivo |
|---|---|
| Ritual de trabalho e persona do agente | `AGENTE_BRAIN_MASTER.md` |
| Produto em detalhe | `contexto/produto.md` |
| Stack técnica | `contexto/stack.md` |
| Regras de negócio (RN-001 a RN-041) | `regras/negocio.md` |
| Regras de segurança | `regras/seguranca.md` |
| Modelo de banco de dados | `docs/modelo-banco.md` |
| Rotas da API | `docs/api-rotas.md` |
| Decisões de arquitetura (ADRs) | `decisoes/arquitetura.md` · `decisoes/estrategia-web-first.md` |
| Cronograma das 4 fases | `cronograma/plano-geral.md` |
| Estado atual e próximo passo | `sessoes/ultima-sessao.md` · `tarefas/em-andamento.md` |
| Histórico das 29 sprints | `sessoes/historico.md` |

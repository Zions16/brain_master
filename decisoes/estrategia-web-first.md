# Estratégia Web First

> **Nota de registro:** esta decisão foi **tomada e executada em 2026-06-04** (Sprint 26/27), mas
> nunca foi escrita. Três arquivos do projeto já apontavam para este documento
> (`tarefas/em-andamento.md`, `cronograma/plano-geral.md`, `sessoes/historico.md`) sem que ele
> existisse. Registrado retroativamente em **2026-08-04**, a partir do histórico de sprints e do
> estado real do código.

---

### ADR-004 — Web First: pausar o mobile e focar no produto web comercial
**Data da decisão:** 2026-06-04
**Data do registro:** 2026-08-04
**Status:** Aceito — **revisto em 2026-11-30**: o mobile foi retomado a pedido da usuária para a
demonstração (ver ADR-006 em `arquitetura.md`). O web continua sendo o produto comercial principal.

**Contexto:**

O plano original (ADR-001, `cronograma/plano-geral.md`) previa três superfícies simultâneas:
app mobile para o campo, dashboard web para o gestor e API backend. O cronograma dos Sprints 3–6
descrevia o fluxo de medição como **primariamente mobile** ("máximo 3 toques até salvar").

Na prática, entre 2026-05-21 e 2026-06-04 o desenvolvimento tomou outro caminho:

- A API e o **web** avançaram muito mais rápido do que o previsto — em duas semanas saíram do zero
  a 9 módulos de API e ~20 páginas web em produção (Sprints 1–25).
- O **mobile** só chegou a scaffold + auth no Sprint 26 (Expo Router v3, SDK 54, Zustand, axios).
  Nenhuma tela de negócio foi construída.
- Manter as duas superfícies em paralelo, com uma pessoa desenvolvendo, dobrava o custo de cada
  feature: toda regra de negócio precisaria ser implementada, testada e mantida duas vezes.
- O gargalo real do projeto passou a ser **comercial, não técnico**: não havia landing page, não
  havia onboarding e não havia forma de cobrar. Sem isso, nenhuma quantidade de app resolve.
- O comprador é o **GESTOR**, e o gestor decide, contrata e paga sentado no escritório — no
  navegador. O funcionário em campo é usuário do produto, mas não é quem assina o contrato.

**Decisão:**

Concentrar 100% do esforço no produto web até que ele esteja **vendável de ponta a ponta**.

1. **Mobile pausado** no estado de scaffold. Nada é apagado — o código permanece em
   `codigo/apps/mobile` e volta quando o web estiver fechado.
2. O **web assume o fluxo completo**, incluindo o registro de medição em campo — o engenheiro usa o
   navegador do celular, não um app nativo.
3. Prioridade passa a ser a cadeia comercial: landing page → cadastro → onboarding → cobrança.
4. O `mobile` é **removido do lint do CI** enquanto pausado, para não gerar ruído em PR
   (ver `tarefas/em-andamento.md`, Sprint 28.1).

**Alternativas consideradas:**

- **Manter mobile e web em paralelo** — descartado: dobra o custo de cada feature sem dobrar a
  entrega de valor. Com um desenvolvedor, atrasa as duas frentes em vez de acelerar uma.
- **Mobile first, web depois** — descartado: quem paga é o gestor, e o gestor compra no navegador.
  Além disso, publicar em App Store/Play Store adiciona semanas de burocracia antes do primeiro
  cliente, e cada correção depende de review de loja.
- **PWA (web instalável no celular) agora** — adiado, não descartado. Resolve boa parte do caso de
  campo com custo baixo, mas não era o gargalo em junho. Fica no backlog.

**Consequências:**

- **Positivas:**
  - Uma superfície para manter, testar e corrigir. Toda regra de negócio vive num lugar só.
  - Permitiu chegar a produto em produção + landing page + billing Stripe em ~4 semanas
    (Sprints 26–29).
  - Deploy sem intermediários: correção sobe em minutos, sem review de loja.
- **Trade-offs:**
  - **O caso de uso de campo fica pior.** Registrar medição no navegador do celular é aceitável,
    mas não é a experiência de "3 toques" que o cronograma prometia.
  - **Sem uso offline.** Obra com sinal ruim é cenário real e comum, e hoje não há resposta para ele.
    (Registrado em `ideias/backlog.md` como prioridade alta.)
  - **Sem notificação push** — os alertas da Fase 2 (material acabando, medição a aprovar) perdem
    o canal mais eficaz.
  - O investimento do Sprint 26 fica parado, e o custo de retomá-lo cresce conforme o web evolui
    (a API muda, o scaffold envelhece).

**Revisão em:**

Reavaliar quando **qualquer uma** destas condições ocorrer:

- O produto web estiver fechado comercialmente (billing funcionando + onboarding + primeiros
  clientes pagantes); **ou**
- Clientes reais reportarem que registrar medição pelo navegador em campo é um bloqueio de uso; **ou**
- A Fase 2 (materiais e alertas) entrar em execução — os alertas em tempo real dependem de push
  para valer a pena.

Ao retomar, avaliar **PWA antes de app nativo**: entrega instalação na tela inicial, offline básico
e push (Android) reaproveitando o código web já existente, a uma fração do custo.

---

*Referenciado por: `tarefas/em-andamento.md` · `cronograma/plano-geral.md` · `sessoes/historico.md`*

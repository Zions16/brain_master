## Continuidade no Codex — 2026-09-11

Este projeto usa Codex como assistente principal. A memória e as decisões existentes continuam válidas no seu escopo, sujeitas ao pedido atual e à verificação do código. Consulte o índice pessoal em `/Users/keilasilva/Documents/New Brain/Codex/INICIO.md` quando precisar recuperar contexto.
Skills antigas em `~/.claude/skills` foram adaptadas para `~/.codex/skills/pessoal-*`. Carregue apenas as aplicáveis. MCPs, comandos e credenciais não são herdados automaticamente. Não espere uma nova instrução quando a tarefa já está autorizada.

# ObrasApp — Instruções para Codex

## REGRA PERMANENTE — Execute sempre ao iniciar

Antes de qualquer código, sugestão ou decisão técnica:

1. Leia `contexto/LEIA_PRIMEIRO.md`
2. Leia `regras/seguranca.md`
3. Leia `regras/codigo.md`
4. Leia `contexto/produto.md`
5. Leia `contexto/stack.md`
6. Leia a sessão mais recente em `sessoes/`
7. Comunique apenas os achados relevantes para a tarefa
8. Continue a tarefa já solicitada; pergunte apenas pelo contexto indispensável que falta

## Sobre o projeto
Brain Master / ObrasApp — plataforma SaaS B2B de gestão de obras.
Foco: medição de produção, pagamento por produção, controle de equipes e materiais.
Ver detalhes completos em `contexto/produto.md`.

## Skills globais relevantes
- `/Users/keilasilva/.codex/skills/pessoal-react-native/SKILL.md` — padrões do app mobile
- `/Users/keilasilva/.codex/skills/pessoal-typescript-nextjs/SKILL.md` — padrões do dashboard web
- `/Users/keilasilva/.codex/skills/pessoal-fastify-nodejs/SKILL.md` — padrões da API backend
- `/Users/keilasilva/.codex/skills/pessoal-supabase-rls/SKILL.md` — banco, auth e segurança (CRÍTICO)
- `/Users/keilasilva/.codex/skills/pessoal-api-integrations/SKILL.md` — integrações externas
- `/Users/keilasilva/.codex/skills/pessoal-git-github-flow/SKILL.md` — fluxo de commits e PRs
- `/Users/keilasilva/.codex/skills/pessoal-debugging-testing/SKILL.md` — testes e debugging
- `/Users/keilasilva/.codex/skills/pessoal-architecture-decisions/SKILL.md` — decisões de arquitetura

## Prioridades
1. Segurança — sempre primeiro
2. Simplicidade — especialmente no mobile (engenheiro em campo)
3. Dados corretos — medição é a unidade central do produto
4. UX simples — funcionário de obra precisa usar sem treinamento

## Banco de dados — Supabase
- Usar `SUPABASE_SERVICE_KEY` apenas no backend (apps/api)
- Usar `EXPO_PUBLIC_SUPABASE_ANON_KEY` no mobile
- Usar `NEXT_PUBLIC_SUPABASE_ANON_KEY` no web
- RLS ativo em todas as tabelas — verificar antes de qualquer deploy
- Migrations versionadas em `supabase/migrations/`
- Ver skill: `/Users/keilasilva/.codex/skills/pessoal-supabase-rls/SKILL.md`

## O que nunca fazer
- Código com credenciais hardcoded
- `SUPABASE_SERVICE_KEY` no frontend ou mobile
- Tabela sem RLS ativo
- Deletar medições (apenas cancelar com motivo no histórico)
- Expor dados de uma empresa para outra
- Push direto na branch main

# Sprint 2 — autenticação real, usuários, empresas e permissões (2026-12-09)

Branch: `feat/sprint2-autenticacao`, criada a partir da `feat/sprint1-infra-seguranca`. Os commits são **locais, sem push**.
Arquitetura: ADR-010 (`decisoes/arquitetura.md`). Nada foi ligado à produção.

## Como rodar

```bash
cd ~/"Brain Master/ObrasApp"
supabase start && supabase test db          # pgTAP 40

cd codigo/apps/api && npm run test:integracao   # 131 testes (recria o banco)
```

Para subir tudo localmente no modo api (o mesmo usado na verificação ponta a ponta):
- **API:** `.env` com `SUPABASE_URL`/`SUPABASE_SERVICE_KEY` do `supabase status -o env`, `JWT_SECRET`,
  `CODIGO_ACESSO_SEGREDO` e `BFF_SEGREDO`. Para usar os **códigos do seed**, rode com `NODE_ENV=test`,
  porque o segredo do seed só é aceito em teste. Depois, `npm run dev`.
- **Web:** `NEXT_PUBLIC_DATA_MODE=api API_URL=http://localhost:3333 BFF_SEGREDO=<o mesmo> npm run build && npm start`.
- **Mobile:** `EXPO_PUBLIC_DATA_MODE=api EXPO_PUBLIC_API_URL=http://<IP-do-Mac>:3333 npx expo start --clear --offline`.

## Endpoints

| Rota | Quem | O que faz |
|---|---|---|
| `POST /auth/login` | público | Login por e-mail e senha. Bloqueia após 5 falhas por (e-mail + IP) ou 20 por IP em 15 min |
| `POST /auth/token-login` | público | Login por código FUN/ENG. Bloqueia após 5 falhas por IP |
| `POST /auth/cadastro` | público | Cria empresa + gestor responsável e já devolve a sessão |
| `POST /auth/sessao/renovar` (alias `/auth/refresh`) | público | Rotação do refresh; reuso revoga a sessão |
| `POST /auth/senha/recuperar` | público | Responde 202 igual exista ou não o e-mail. Token de 30 min, uso único |
| `POST /auth/senha/redefinir` | público | Troca a senha e encerra todas as sessões |
| `GET /auth/eu` | autenticado | Perfil, empresa, estado da conta e permissões da matriz |
| `POST /auth/logout` | autenticado | Revoga a sessão atual |
| `POST /auth/sessoes/encerrar-todas` | autenticado | Revoga as sessões de todos os aparelhos |
| `GET /empresa` | todos os perfis | A própria empresa (nunca vem do cliente) |
| `PATCH /empresa` | GESTOR | Nome, CNPJ e gestor responsável (um gestor ativo da empresa) |
| `GET /usuarios`, `GET /usuarios/:id` | GESTOR | Só usuários da própria empresa |
| `PATCH /usuarios/:id` | GESTOR | Nome, perfil (entre GESTOR, FINANCEIRO e COMPRAS) e ativo. Ninguém altera o próprio perfil ou se desativa. Mudar o perfil ou desativar encerra as sessões |
| `POST /convites`, `GET /convites`, `DELETE /convites/:id` | GESTOR | Convite por e-mail (7 dias). Reenviar invalida o anterior |
| `GET /convites/consultar?token=` | público | Prévia para a tela de aceite |
| `POST /convites/aceitar` | público | Cria a conta na empresa do convite e já entra. Aceite atômico |
| `POST /engenheiros/:id/revogar-codigo`, `POST /funcionarios/:id/revogar-codigo` | GESTOR | Remove o código e encerra as sessões |

## Banco

Migration `20261208000000_sprint2_autenticacao_usuarios.sql`:

| Item | O que mudou |
|---|---|
| `usuario` | Novos `email` (espelho do Auth), `ativo`, `atualizado_em` |
| `empresa` | `status` com CHECK (`ativo`/`suspenso`/`cancelado`), `gestor_responsavel_id`, `atualizado_em` |
| `convite` | Nova tabela. Token só como SHA-256; um convite pendente por e-mail e empresa |
| `recuperacao_senha` | Nova tabela. Token só como SHA-256 |
| `bm_verificar_senha(email, senha)` | Função `SECURITY DEFINER`, executável só pela `service_role` |
| Tabelas usadas | As anteriores, mais `sessao` e `tentativa_acesso` (Sprint 1) e o `auth.users` (via admin) |

### RLS e privilégios (pgTAP `rls_sprint2.test.sql`, 14 testes)

Correções de falhas achadas na auditoria, exploráveis por acesso direto com a anon key e o JWT do próprio usuário:

| Falha | Antes | Agora |
|---|---|---|
| `obra_usuario` | Um gestor de B se vinculava a uma obra de A e lia as medições de A | Obra **e** usuário precisam ser da própria empresa (funções `SECURITY DEFINER` evitam recursão entre as políticas) |
| `medicao_historico` | Inseria histórico imutável em medição de qualquer empresa | Só em medição de obra vinculada e com `alterado_por = auth.uid()` |
| Hash do código de acesso | Legível pelos colegas da empresa | Invisível: sem privilégio de coluna |
| `usuario` e `empresa` | — | Sem INSERT/UPDATE/DELETE para anon e authenticated, então ninguém escala o próprio perfil |
| `convite`, `recuperacao_senha`, `sessao` e `tentativa_acesso` | — | Inacessíveis para anon e authenticated |

## Web (modo api)

- **BFF** em `src/app/api`: sessão, senha, convite e `proxy/[...caminho]`. Os tokens ficam só em cookies httpOnly.
- **Telas:** login (e-mail e código), "Esqueci minha senha", `/recuperar-senha`, `/redefinir-senha`, `/convite`, cadastro e
  "Meu perfil" (dados reais, alterar senha pelo link, encerrar sessões).
- **Proteção de rotas:** o middleware reconhece a sessão pelos cookies, e o AppShell confere a sessão no servidor antes de mostrar as telas.
- **Redirecionamento:** o login leva à tela inicial de cada perfil.
- **Modo demo:** inalterado, conferido no navegador.

## Mobile (modo api)

- **Sessão:** usa o `criarGestorSessao`, com o refresh no SecureStore e o access em memória.
- **Telas:** login real, recuperação, cadastro, "Meu perfil" com dados reais, "Encerrar todas as sessões" e sair revogando a sessão.
- **Abertura do app:** a sessão é restaurada a partir do refresh guardado; se ela for revogada em outro lugar, o app volta ao login.
- **Redefinir a senha:** o link do e-mail abre a tela do web.

## Testes

| Conjunto | Resultado |
|---|---|
| pgTAP (banco) | 40/40 |
| Integração da API (Supabase local) | 131/131: 72 da Sprint 1 + 59 da Sprint 2 (autenticação 25, empresa/usuários/convites 28, cliente de sessão contra a API real 6) |
| Unitários (api, permissões, api-client) | 16 + 8 + 11 |
| Lint, tipos e testes (turbo) | 18/18 |
| Prova de mutação | 6 proteções desligadas → 6 detectadas (bloqueio por e-mail+IP, bloqueio por IP, revogação na troca de senha, auto-alteração, aceite atômico de convite, renovação única) |
| Web ponta a ponta (API real + `next build/start`) | Login por e-mail e código no navegador, `document.cookie` vazio, CSRF 403, renovação com rotação, encerrar sessões → login, modo demo conferido |
| Mobile | `tsc`, expo-doctor 20/20, `expo export` nos dois modos (modo api sem dados fictícios; modo demo sem o código de login real). **Não aberto em aparelho** |

## Pendências e decisões abertas

- **Mobile no aparelho:** abrir no modo api no Samsung exige a API acessível na rede (LAN ou staging).
- **Produção e staging:** desligar o cadastro público (Authentication → Providers) e configurar `BFF_SEGREDO` na API e no web.
- **E-mail:** o envio real precisa de `RESEND_API_KEY` e de um domínio remetente verificado. Sem eles, convites e recuperação não chegam.
- **Telas de outros módulos no modo api** (painel, obras etc.) ainda mostram "ainda não está ligada à API". As telas de
  gestão de usuários e convites no web e no mobile **não foram ligadas**: o pedido era ligar só autenticação e perfil. A API está pronta.
- **Não existe:** troca de senha com a senha atual (usa-se o link de recuperação), edição do próprio cadastro e MFA.
- **Imagem local do Supabase:** chamar uma função sem EXECUTE após `SET ROLE` como superusuário derruba o backend
  (segfault). Pelo PostgREST isso não acontece (42501). Vale reportar à Supabase.

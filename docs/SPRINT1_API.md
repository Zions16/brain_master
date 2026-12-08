# Sprint 1 — infraestrutura e segurança da API (2026-12-07)

Branch: `feat/sprint1-infra-seguranca` (local, sem push). Nenhuma tela foi ligada à API; web e mobile continuam em
modo demonstração.

## Como rodar localmente

```bash
cd ~/"Brain Master/ObrasApp"
supabase start                      # Docker ligado; 13 migrations + seed de teste
supabase test db                    # pgTAP: RLS + imutabilidade (26)

cd codigo
npm install
npm run lint && npm run type-check && npm run test   # turbo: unitários de api, permissoes, api-client

cd apps/api
npm run test:integracao             # 72 testes contra o Supabase local (recria o banco antes)
```

Para subir a API local é preciso um `.env` com **`JWT_SECRET` e `CODIGO_ACESSO_SEGREDO`** (cada um gerado com
`openssl rand -hex 32`, e diferentes entre si). Sem eles, a API não inicia. Se o seu `apps/api/.env` antigo tinha só o
`JWT_SECRET`, acrescente o segundo. Contra o Supabase local, use `API_URL` e `SERVICE_ROLE_KEY` de
`supabase status -o env`.

## Correções de segurança

| Item | O que mudou | Prova |
|---|---|---|
| **S1** | `GET /medicoes/pendentes` filtra pelas obras da empresa (a service_role ignora RLS) | `isolamento.test.ts`, bloco S1 |
| **S2** | Fastify 5.12.8, @fastify/jwt 10.2.9, fast-jwt 6.3.7 | `npm audit --omit=dev --workspace=@brain-master/api`: 0 críticas |
| **S3** | `JWT_SECRET` e `CODIGO_ACESSO_SEGREDO` obrigatórios, ≥ 32 bytes, sem valores conhecidos; HS256 com `iss`/`aud` fixos; access token de 1 h | `autenticacao.test.ts`, incluindo o processo real saindo com código 1 |
| **S4** | FUNCIONARIO só recebe os próprios registros; a medição de outro funcionário dá 403 | `isolamento.test.ts`, bloco RN-032 |
| **S5** | ENGENHEIRO só acessa obras de `obra_usuario` e só vê funcionários dessas obras | `isolamento.test.ts`, bloco RN-031 |
| **S6** | Código FUN/ENG com 8 caracteres via `crypto.randomInt`, só HMAC no banco, bloqueio após 5 falhas em 15 min por IP, sessão revogável, refresh com rotação | `autenticacao.test.ts`, blocos S6 |
| **S7** | Triggers no banco (valem para a service_role) | `supabase/tests/imutabilidade.test.sql` + `integridade-infra.test.ts` |
| **RN-033** | COMPRAS sem medições, serviços (preços) e pagamentos | `isolamento.test.ts` |

**Prova de mutação:** com as proteções de S1, S4 e S5 desligadas de propósito, 7 testes falharam. Isso mostra que os testes
detectam a falha e não só confirmam respostas 200.

## Mudanças de contrato da API

| Antes | Agora |
|---|---|
| Erro: `{ statusCode, error, message }` | `{ statusCode, code, message, error }`; `code` é estável (`@brain-master/contracts`) |
| Código `FUN-XXXXX` / `ENG-XXXXX` (5 caracteres) | `FUN-XXXXXXXX` / `ENG-XXXXXXXX` (8 caracteres, sem I, L, O, 0, 1); aceita minúsculas |
| `token-login` → `{ access_token (7 dias), usuario }` | `{ access_token (1 h), refresh_token, expires_in, usuario.sessao_id }` |
| — | `POST /auth/sessao/renovar { refresh_token }` (rotação; reuso revoga a sessão) |
| `logout` de código não revogava nada | Revoga a sessão; o access token deixa de valer na hora |
| Listagens de engenheiros e membros traziam `token_acesso` | Trazem `codigo_acesso_gerado_em`. O código aparece **uma vez**, em `codigo_acesso` na criação ou regeneração |
| — | `POST /funcionarios/:id/regenerar-codigo` (gestor); encerra as sessões |
| COMPRAS lia medições e serviços | 403 `SEM_PERMISSAO` |
| FUNCIONARIO lia serviços de qualquer obra, com preço de cobrança | Só a própria obra, sem `valor_cobranca` |
| ENGENHEIRO lia qualquer obra da empresa | Só as vinculadas (403 `OBRA_NAO_VINCULADA`) |
| `valor_contrato`/`lucro_esperado` para qualquer perfil | Só GESTOR e FINANCEIRO |
| `/health` → `{ status }` | `{ status, versao, banco }` |

## Banco

- As migrations foram **renomeadas** para versões únicas de 14 dígitos, porque havia versões repetidas.
- A `obra_vinculada` foi **antecipada**: a migration `schema_completo` usava a função antes de ela existir, então o banco
  não subia do zero.
- O conteúdo das migrations antigas **não mudou**.
- Novas migrations: `20261207000000_sprint1_imutabilidade` e `20261207000001_sprint1_codigo_acesso_sessao`. A segunda
  **remove `token_acesso`** e cria `sessao` e `tentativa_acesso`.
- Na produção, os códigos atuais deixam de valer depois da migration e o gestor precisa regenerá-los.

## Pacotes novos

- `@brain-master/contracts`: tipos de domínio, `interface Repository` (44 operações) e `DemoControls`, erros,
  `lerModoDados`.
- `@brain-master/permissoes`: matriz perfil × ação → escopo.
- `@brain-master/api-client`: `fetch`, timeout, indisponibilidade, `ApiError` e renovação de sessão. O
  `criarRepositorioApi` responde `NAO_IMPLEMENTADO` em todas as operações por enquanto.

## Modo de dados (demo | api)

- **Web** (`NEXT_PUBLIC_DATA_MODE`): o `next.config.js` troca `src/data/fonte.ts` por `fonte.api.ts`.
- **Mobile** (`EXPO_PUBLIC_DATA_MODE`): o `metro.config.js` faz a mesma troca.
- **Regras:** ausente = `demo`; valor inválido derruba o build; `api` exige a URL da API.
- **Verificado por inspeção do bundle:** no modo `api`, nenhum arquivo contém a base fictícia.
- **Pendência:** no modo `api`, as telas existem mas mostram erro (`NAO_IMPLEMENTADO`), e os controles da demo
  (restaurar base, simular assinatura) respondem `MODO_DEMO_INDISPONIVEL`. Esconder esses controles faz parte da integração.

## Pendências conhecidas

- **Desativar funcionário** pela API não existe (`editarFuncionarioSchema` não tem `ativo`). Entra no Módulo 5,
  junto com a revogação de sessões. A renovação de sessão já recusa funcionário inativo, mas um access token emitido
  continua valendo até 1 h.
- O **login por e-mail** continua usando o token do Supabase Auth. A emissão única de tokens pela API fica para o Módulo 2.
- O **bloqueio de tentativas** é por IP. Por empresa não dá, porque a empresa só é conhecida depois que o código casa.
- O **web** continua com críticas de dependência: ver `docs/TRILHA_S8_WEB.md`.
- **Trial de 14 dias:** a decisão está registrada, mas a API ainda usa `TRIAL_DAYS = 7` no checkout do Stripe. O billing
  completo ficou fora desta sprint.

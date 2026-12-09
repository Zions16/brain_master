# Supabase staging — como ativar

**Status: preparado, NÃO criado.** Criar um projeto remoto exige a sua autorização (conta, plano e
credenciais). Nada nesta sprint tocou o projeto de produção (`cojljgnuvievwsxmvdaa`).

## O que o staging precisa ter

| Requisito | Como fica atendido |
|---|---|
| Banco independente | Projeto Supabase **novo** (ex.: `brain-master-staging`), na **mesma região** da produção |
| Credenciais independentes | URL, service key, anon key, `JWT_SECRET` e `CODIGO_ACESSO_SEGREDO` **próprios**. Nunca copiar os da produção |
| Migrations versionadas | As 13 de `supabase/migrations/`, aplicadas com `supabase db push` |
| Políticas RLS | Vêm nas migrations. Conferir com `supabase test db --linked` (pgTAP) |
| Imutabilidade (S7) | Vem na migration `20261207000000_sprint1_imutabilidade.sql` |
| Dados fictícios | `supabase/seeds/seed_teste.sql` (2 empresas, 5 perfis). **Nunca** dados reais |
| Usuários de teste | Os do seed, com senha trocada e códigos regenerados (ver passo 5) |

## Antes de criar

1. Confirme no painel se a organização comporta mais um projeto **sem custo**. Se exigir plano pago, pare e
   decida: a regra desta sprint é não criar recurso pago.
2. Use a **mesma região** da produção, para os testes de latência refletirem a realidade.

## Passo a passo (depois da autorização)

```bash
cd ~/"Brain Master/ObrasApp"

# 1. criar o projeto pelo painel (ou: supabase projects create brain-master-staging --region <região>)
# 2. vincular a pasta ao projeto de STAGING (nunca ao de produção)
supabase link --project-ref <ref-do-staging>

# 3. conferir o que vai ser aplicado e aplicar as migrations
supabase db push --dry-run
supabase db push

# 4. dados fictícios (o seed também cria os usuários do Auth)
supabase db push --include-seed   # ou: psql "$STAGING_DB_URL" -f supabase/seeds/seed_teste.sql

# 5. testes do banco contra o staging
supabase test db --linked
```

Depois do seed:
- **Senhas:** o seed usa uma senha conhecida (`Senha-Teste-Local-123`, publicada no repositório). No staging, troque a senha de
  cada usuário em *Authentication → Users*, ou desative os que não forem usados.
- **Códigos FUN/ENG:** os hashes do seed foram gerados com o segredo de **teste**, que a API recusa fora de
  `NODE_ENV=test`. Por isso, no staging esses códigos **não funcionam**. O gestor de teste deve regenerá-los pela API:
  `POST /api/v1/funcionarios/:id/regenerar-codigo` e `POST /api/v1/engenheiros/:id/regenerar-token`.
  O código novo aparece uma vez, na resposta.

## Variáveis da API de staging

| Variável | Valor |
|---|---|
| `NODE_ENV` | `production` (a API de staging roda como produção) |
| `SUPABASE_URL` / `SUPABASE_SERVICE_KEY` | Do projeto de **staging** |
| `JWT_SECRET` | `openssl rand -hex 32` (exclusivo do staging) |
| `CODIGO_ACESSO_SEGREDO` | `openssl rand -hex 32` (exclusivo do staging, diferente do anterior) |
| `TRUST_PROXY` | `1` (há um proxy do provedor na frente) |
| `BFF_SEGREDO` | `openssl rand -hex 32` — o MESMO valor no servidor do web de staging (ADR-010) |
| `APP_URL` | URL do web de staging (links de convite e recuperação de senha) |
| `RESEND_API_KEY` | chave de envio de e-mail (sem ela, convites e recuperação não chegam) |
| `ALLOWED_ORIGINS` | URLs de preview do web de staging |
| `STRIPE_*` | **Somente chaves de teste** (`sk_test_…`). Billing completo fica para outra sprint |

Os segredos ficam **só no provedor** (painel do hosting) e nunca no repositório.

## Ajuste obrigatório no painel (Sprint 2)

- *Authentication → Providers → Email*: manter o provedor ligado, mas **desligar "Allow new users to sign up"**.
  As contas são criadas só pela API (cadastro e convites — ADR-010).

## Cuidados

- `supabase link` grava o vínculo em `supabase/.temp/`, que está no `.gitignore`. Confira com `supabase status`
  **antes** de qualquer `db push`, para não aplicar no projeto errado.
- O código continua usando `supabase db reset` **só localmente**. Nunca rode `reset` com `--linked`.
- Ao aplicar estas migrations na **produção** (sprint futura), os códigos de acesso antigos deixam de valer.
  É preciso combinar com os clientes e regenerar os códigos.

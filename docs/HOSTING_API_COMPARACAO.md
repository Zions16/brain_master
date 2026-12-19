# Hosting da API — comparação (Sprint 1, 2026-12-07)

**Status: aguardando decisão da usuária.** Nenhum serviço foi criado, migrado ou alterado.

Contexto do Brain Master:
- API Fastify 5 em container (`codigo/apps/api/Dockerfile`, Node 22, `tsx`), sempre ligada.
- Banco: Supabase (externo). Cada requisição autenticada faz de 1 a 4 consultas, então a **distância
  API ↔ banco pesa mais do que a distância usuário ↔ API**.
- Usuários no Brasil (engenheiros e funcionários em obra, rede móvel).
- Histórico: a API saiu do ar em jul/2026 quando o trial do Railway expirou.

Fontes: páginas oficiais de preço e documentação lidas em 2026-12-07:
- [railway.com/pricing](https://railway.com/pricing) e [docs.railway.com](https://docs.railway.com/reference/deployment-regions)
- [render.com/pricing](https://render.com/pricing), [render.com/docs/free](https://render.com/docs/free) e
  [render.com/docs/regions](https://render.com/docs/regions)
- [fly.io/pricing](https://fly.io/pricing) e [docs.fly.io](https://docs.fly.io/about/pricing)

Os cálculos de custo são estimativas a partir dessas páginas. Confirme no painel antes de contratar.

## Comparação

| Critério | Railway | Render | Fly.io |
|---|---|---|---|
| **Custo de 1 instância sempre ligada (512 MB)** | Plano Hobby, US$ 5/mês com US$ 5 de uso incluído. Pelos preços de uso (US$ 10/GB RAM, US$ 20/vCPU), 0,5 vCPU + 0,5 GB a 100% dão **até ~US$ 15/mês**; com CPU ociosa costuma ficar perto de US$ 5–8 | Workspace Hobby US$ 0 + instância `0.5c-512mb` **US$ 7/mês fixo** | `shared-cpu-1x` 512 MB **US$ 3,69/mês**; em São Paulo (multiplicador 1,615) **≈ US$ 5,96/mês** |
| **Créditos incluídos** | US$ 5/mês (Hobby) | — | US$ 5/mês de uso no plano Free com cartão |
| **Suspensão por inatividade** | Plano Free dorme após 5–10 min sem tráfego de saída; o Hobby não dorme. Trial de 30 dias **para os deploys** ao terminar | Free dorme após 15 min sem tráfego de entrada (≈1 min para acordar) e pode ser suspenso por "acessar banco externo"; a instância paga não dorme | Depende do `fly.toml`: o `fly launch` gera *scale to zero* por padrão (≈2 s para acordar); basta `min_machines_running = 1` |
| **Docker** | Sim (Dockerfile) — já configurado (`railway.toml`) | Sim, em todos os planos | Sim (`fly deploy`) |
| **Deploy pelo GitHub** | Nativo, com "Wait for CI" | Nativo (auto-deploy) | Via GitHub Actions (`flyctl deploy`) |
| **Região no Brasil** | **Não** (EUA, Amsterdã, Singapura) | **Não** (Oregon, Ohio, Virgínia, Frankfurt, Singapura) | **Sim** — São Paulo (`gru`) |
| **Logs** | 7 dias (Hobby) | 7 dias (Hobby), *log streams* | Exportação, Prometheus/Grafana gerenciados; retenção não informada |
| **Métricas e health check** | Health check só no deploy (não monitora depois) | Health checks, métricas e **deploy sem downtime** em todos os planos | Métricas gerenciadas; health check pelo `fly.toml` |
| **Escala** | Até 6 réplicas (Hobby), vertical até 48 GB | Vertical em todos; autoscaling horizontal só no Pro (US$ 25/mês) | Máquinas por região, multi-região; RAM extra US$ 6/GB |
| **Tráfego de saída** | US$ 0,05/GB | 5 GB incluídos, depois US$ 0,15/GB | US$ 0,04/GB na América do Sul (as páginas divergem entre cobrar por origem ou por destino) |
| **Manutenção** | Baixa (já existe Dockerfile e `railway.toml`) | Baixa (painel completo, sem arquivo extra) | Média (`fly.toml`, workflow do GitHub, monitoramento para montar) |

## Análise

- **Railway:** é o menor esforço imediato, porque o projeto já tem `railway.toml`. Mas o custo depende do uso, não há
  região no Brasil e o histórico de queda por fim de trial pesa. Só faz sentido no plano **Hobby pago**, nunca em trial.
- **Render:** custo **fixo e previsível** (US$ 7), *health checks*, métricas e deploy sem downtime incluídos, com a
  menor manutenção. O ponto fraco é não ter região no Brasil: a API ficaria na Virgínia.
- **Fly.io:** é o **mais barato** e o **único com São Paulo**. Em troca, exige mais configuração e monitoramento
  montados por nós. Também é preciso lembrar de desligar o *scale to zero*.

## Recomendação

**A API deve ficar na mesma região do banco de produção.** A região do Supabase atual (`cojljgnuvievwsxmvdaa`)
não foi consultada nesta sprint, porque o acesso à produção não foi autorizado. Confira em
*Project Settings → General → Region*.

| Se o Supabase estiver em… | Recomendação | Por quê |
|---|---|---|
| **São Paulo (`sa-east-1`)** | **Fly.io, região `gru`**, 1 máquina `shared-cpu-1x` 512 MB com `min_machines_running = 1` (≈ US$ 6/mês) | Banco e API na mesma cidade: as consultas por requisição ficam com latência mínima, e o usuário brasileiro também fica perto |
| **EUA Leste (`us-east-1`)** | **Render**, região Virgínia, instância `0.5c-512mb` (US$ 7/mês) | Mesma região do banco, custo fixo e operação mais simples |

Nos dois casos:
- nada de plano grátis ou trial para a API de produção;
- `TRUST_PROXY=1` (há um proxy na frente);
- `/health` como *health check*;
- deploy automático só depois do CI verde.

**Próximo passo (exige sua aprovação):** informar a região do Supabase e escolher o provedor. Depois disso,
crio a configuração (`fly.toml` ou um *blueprint* do Render) primeiro em **staging**.

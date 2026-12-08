# Trilha S8 — vulnerabilidades do web (Next.js e Sentry)

**Status: documentada, NÃO executada** (decisão da Sprint 1: não migrar o Next nesta sprint).
Levantamento: `npm audit --omit=dev --workspace=@brain-master/web` em 2026-12-07.

## Versões instaladas

| Pacote | Versão | Situação |
|---|---|---|
| `next` | 14.2.35 (última da linha 14) | **Crítico.** Não há correção na linha 14. As correções começam no 15.5.24 e cobrem tudo a partir do 16.5.1 |
| `@sentry/nextjs` | 10.56.0 | **Crítico** (GHSA-mchm-gjx6-7h55, *bypass* de middleware com *tunnel route*). Corrigido no **10.75.2**, ainda na versão 10 |
| `react` / `react-dom` | 18.3.1 | O Next 15/16 exige React 19 |
| `axios` | 1.16.1 | Alto (várias). Corrigido no 1.20+; o web usa só em `src/lib/api.ts`, que será substituído pelo `@brain-master/api-client` |
| `postcss` (via next) | ≤ 8.5.22 | Alto; corrigido junto com o Next |
| `zod` | 3.25.76 | Alto (GHSA-mrhx-c7xc-m3w5); corrigido no 4.6.7 (versão maior) |

Totais em produção: 2 críticas, 9 altas, 7 moderadas, 2 baixas.

## Críticas do Next 14 e exposição real do Brain Master

| Aviso | Afeta o Brain Master? |
|---|---|
| RCE no Image Optimization API com SVG/AVIF (GHSA-2464-fhr4-w9xw, GHSA-2xp9-vwfh-vxw4) | **Parcialmente.** O código **não usa** `next/image` (0 arquivos) nem `remotePatterns`, mas o endpoint `/_next/image` fica ativo por padrão |
| RCE em servidores Windows (GHSA-p293-qw3h-jr36) | Não (Vercel/Linux) |
| DoS e SSRF em Server Actions | Baixa: o código não tem `'use server'` |
| SSRF em *rewrites* | Não há `rewrites` no `next.config.js` |
| Sentry: *bypass* de middleware via *tunnel route* | Não há `tunnelRoute` configurado |

Conclusão: o risco prático hoje é **menor** do que a lista sugere, porque o web é uma demonstração sem dados reais.
Mesmo assim, **a trilha precisa estar concluída antes de o web receber dados reais** (Módulo 2 do plano em diante).

## Mitigações imediatas possíveis (baixo risco, aguardam aprovação)

1. `images: { unoptimized: true }` no `next.config.js`: desliga o `/_next/image`. O web não usa o otimizador.
2. `@sentry/nextjs` 10.56 → **10.75.2**: atualização menor dentro da versão 10, que fecha o crítico do Sentry.

## Estratégia de correção (trilha própria, depois do Módulo 3)

1. **Branch própria** a partir da `main` integrada: `feat/web-next16`.
2. **React 18 → 19 e Next 14 → 16**, seguindo o guia oficial de cada versão (APIs assíncronas
   `cookies()`/`headers()`/`params`, cache, `next lint` removido no 16).
3. Remover o `overrides` de React 18 do `codigo/package.json`. Com o web em React 19, o **mobile pode voltar aos
   workspaces** (o motivo do ADR-006 deixa de existir).
4. Trocar o `axios` do web pelo `@brain-master/api-client`.
5. zod 3 → 4 em `packages/validators`, junto com a API. É uma versão maior, então exige revisar todos os schemas.
6. Critério de pronto:
   - `npm audit --omit=dev` do web sem críticas nem altas;
   - `next build` nos modos demo e api;
   - as telas da demo conferidas visualmente;
   - o job `security` do CI passa a ser **bloqueante** para o web.

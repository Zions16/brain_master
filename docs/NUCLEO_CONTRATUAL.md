# Núcleo contratual + integração da Central de Importação

**Data:** 2026-12-10 · **Branch:** `feat/central-importacao-propostas` (sem commit) · **ADR:** 011
**Migration:** `supabase/migrations/20261210000000_nucleo_contratual.sql` · **Testes:** `supabase/tests/nucleo_contratual.test.sql`,
`codigo/apps/api/test/integracao/importacao.test.ts`

## 1. Arquitetura

```
arquivo (.xlsx/.csv)
  └─ @brain-master/importacao        extração → interpretação → validação (puro, sem banco)
       └─ API /importacoes            guarda a ANÁLISE em revisão (bm_registrar_importacao)
            └─ revisão humana         descartar (com motivo) · aprovar = PRÓXIMA ETAPA
                 └─ núcleo contratual cliente → contrato → local → contrato_item → boletim → NF
```

- Nada entra no núcleo contratual sem decisão humana: hoje a API só guarda a análise (`importacao`,
  status `em_revisao`) e permite descartar. A aprovação com gravação é a próxima etapa.
- `boletim_medicao` é a medição do **cliente** (contratual). `medicao` continua sendo a produção do
  funcionário; as duas não se misturam (decisão D2).
- O banco é a última barreira: as regras abaixo valem também para a `service_role` da API.

## 2. Entidades e relacionamentos

| Tabela | Papel | Ligações (todas com `empresa_id` na chave) |
|---|---|---|
| `arquivo` | arquivo enviado: nome, formato, tamanho, sha256 (único por empresa) | — |
| `importacao` | análise guardada para revisão; status `em_revisao`/`aprovada`/`descartada` | arquivo |
| `cliente` | contratante (CPF/CNPJ só dígitos, único por empresa) | — |
| `contrato` | contrato de venda ao cliente numa obra (número único por empresa) | obra, cliente |
| `contrato_composicao` | composição informada (material × mão de obra); não é custo nem preço | contrato |
| `local` | bloco/torre/pavimento/setor… hierárquico | obra; pai na **mesma obra** |
| `contrato_item` | serviço contratado: preço 10 casas, quantidade 6, valor calculado | contrato; obra **do contrato**; local **da mesma obra** |
| `boletim_medicao` | medição do cliente (nº único por contrato, exceto cancelados) | contrato |
| `boletim_item` | quantidade medida no período; preço copiado do item | boletim; item **do mesmo contrato** |
| `documento_fiscal` | NFS-e (chave única por empresa); vínculos manuais opcionais | cliente, contrato, boletim |
| `auditoria_contratual` | histórico append-only (antes/depois, usuário, data) | — |

As ligações usam chaves estrangeiras **compostas** (`empresa_id, id`), então um registro nunca aponta
para outro de outra empresa, nem quando a API grava com a `service_role`.

Todo registro de domínio tem `origem_importacao_id` + `origem` (aba, célula, linha, fórmula) para
rastrear de onde veio.

## 3. Precisão financeira (decisão D1, revisada)

| Grandeza | Tipo | Exibição |
|---|---|---|
| preço unitário | `numeric(20,10)` · `Preco10` no pacote | 2 casas na tela |
| quantidade | `numeric(18,6)` · `Dec6` | até 6 casas |
| dinheiro | `numeric(16,2)` · centavos (`bigint`) | R$ 0,00 |

**Arredondamento:** valor da linha = quantidade × preço calculado exato e arredondado **uma vez** a
centavos, meio para longe do zero (`round(numeric, 2)` no banco = `valorLinha` no pacote). Totais =
soma dos valores de linha já arredondados. Nenhum valor intermediário é arredondado antes.

**A diferença de R$ 0,01 da planilha real (investigada):**
- Com o preço cortado em 6 casas, o período dava R$ 73.734,01 e o item 1 da cópia anônima dava
  R$ 200.263,76. A tolerância antiga de 1 centavo por linha escondia isso.
- Com 10 casas, as 34 linhas batem ao centavo com a planilha (tolerância agora é **zero**) e o período
  dá R$ 73.734,00.
- O valor contratado total continua 1 centavo diferente: a célula F48 mostra R$ 1.077.412,08 porque
  soma valores **sem arredondar**, mas as linhas que a própria planilha mostra somam R$ 1.077.412,07.
  O sistema não iguala em silêncio: gera o alerta `DIFERENCA_DE_ARREDONDAMENTO` (aviso) com os dois
  valores e a soma das linhas, e vale o valor do sistema.

## 4. Segurança

| Regra | Onde | Código |
|---|---|---|
| Isolamento entre empresas | FKs compostas + RLS + filtro por empresa na API | — |
| Leitura direta (anon key + JWT) só GESTOR/FINANCEIRO da própria empresa | RLS `bm_le_contratual` | — |
| Escrita direta no banco negada (só pela API) | privilégios | — |
| Conteúdo da análise invisível no acesso direto | privilégio por coluna | — |
| Nada é apagado; TRUNCATE bloqueado | triggers | RN-050 |
| Histórico append-only, com usuário | trigger + bloqueio | RN-051 |
| Arquivo imutável; importação decidida uma vez; análise original não muda | triggers | RN-052 |
| Boletim aprovado imutável; só cancela com motivo; cancelado é final; sem itens não aprova | triggers + CHECK | RN-053 |
| Acumulado medido não passa do contratado; preço do boletim vem do contrato | trigger | RN-054 |
| Item com medição aprovada: preço, quantidade, unidade e local congelados | trigger | RN-055 |
| NF: chave, número, partes e valores imutáveis (só situação e vínculos) | trigger | RN-056 |

**Permissões (matriz `@brain-master/permissoes`):** `clientes.ver`, `contratos.ver`, `boletins.ver`,
`fiscal.ver` → GESTOR e FINANCEIRO; `*.gerenciar`, `boletins.aprovar`, `importacao.*` → GESTOR
(`fiscal.gerenciar` também FINANCEIRO). ENGENHEIRO, COMPRAS e FUNCIONARIO não veem valores
contratuais até a decisão D3.

## 5. API

| Método | Rota | Ação | Resultado |
|---|---|---|---|
| POST | `/api/v1/importacoes` | `importacao.enviar` | `{ nome, conteudo_base64, mime? }` → análise em revisão (201); recusado 422 `ARQUIVO_RECUSADO`; repetido 409 `ARQUIVO_JA_ENVIADO` |
| GET | `/api/v1/importacoes` | `importacao.ver` | lista da empresa (resumo) |
| GET | `/api/v1/importacoes/:id` | `importacao.ver` | detalhe com a análise; de outra empresa → 404 |
| POST | `/api/v1/importacoes/:id/descartar` | `importacao.decidir` | `{ motivo }`; decidida → 409 `IMPORTACAO_JA_DECIDIDA` |

Limite: 20 MB por arquivo (corpo até 28 MB em base64). O conteúdo do arquivo não é guardado nem vai
para logs; ficam o hash, o nome e as origens célula a célula.

## 6. Evidências (2026-12-10)

| Suíte | Resultado |
|---|---|
| pgTAP (banco) | 91/91 (40 anteriores + 51 novos) |
| Integração da API (Supabase local) | 144/144 (131 anteriores + 13 novos) |
| `@brain-master/importacao` | 65 + 1 com o arquivo real (66/66 com `BM_FIXTURES_REAIS`) |
| turbo lint + type-check + test | 21/21 |
| mobile `tsc --noEmit` | sem erros |

Mutações (proteção removida → teste falha): filtro de empresa no detalhe da importação; preço de volta
a 6 casas; triggers de imutabilidade do boletim/item; RLS aberta em `contrato`. As quatro foram detectadas.
Os testes também acharam um defeito real na migration: `CHECK (... length(trim(motivo)) >= 3)` aceitava
motivo NULL (CHECK aceita NULL); corrigido com `coalesce`.

## 7. Pendências

- Aprovar importação → gravar no núcleo contratual (serviço transacional; revisão campo a campo;
  escolha de obra/cliente quando ausentes na planilha).
- Guardar o arquivo original no Storage (bucket privado por empresa); hoje fica só o hash.
- Telas web/mobile da Central de Importação; modo demo com dados fictícios.
- Decisões D3 (engenheiro e preços), D6, D7, D9, D10; parser de NFS-e (PDF).

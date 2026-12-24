# Central de Importação + Gerador de Propostas — Análise e Arquitetura (Entrega A)

> Identificadores reais (CNPJs, chave da NF, endereços, pedido) ficam só na cópia fora do Git:
> `~/Brain Master/fixtures-reais/CENTRAL_IMPORTACAO_PROPOSTAS.com-dados-reais.md` (decisão D8).

**Data:** 2026-12-10 · **Status:** Entrega A aprovada; Entrega B1 implementada (ver seção 16) · **Branch:** `feat/central-importacao-propostas`
**ADRs:** ADR-011 (pipeline e modelo canônico) e ADR-012 (geração de Excel por edição do pacote original).

Nada foi implementado nem gravado no banco. Este documento responde à seção "Entrega esperada" dos dois
briefings e lista as divergências que precisam de decisão **antes** do código (seção 12).

---

## 1. Estado real verificado antes da análise

| Item | Resultado (2026-12-09/10) |
|---|---|
| Git | `feat/sprint2-autenticacao` limpa, 6 commits da Sprint 2, sem push |
| Testes | pgTAP 40/40 · integração da API 131/131 · turbo lint/type-check/test 18/18 |
| Sprint 2 | Concluída localmente; pendente só abrir o mobile no Samsung em modo api |
| Banco | 14 tabelas: `empresa`, `usuario`, `obra`, `obra_usuario`, `funcionario`, `servico` (por obra), `medicao` (produção do funcionário), `medicao_historico`, `pagamento`, `sessao`, `convite`, `recuperacao_senha`, `tentativa_acesso` |

**Não existem hoje:** cliente/contratante, contrato, item de contrato, local/bloco, boletim de medição do
cliente, documento fiscal, faturamento, recebimento, custos, catálogo de serviços da empresa, propostas.

---

## 2. Análise dos três documentos

### 2.1 planilha real de boletim ("BM Tech Norte"; original fora do Git) — boletim de medição contratual (1ª medição)

**Estrutura física**
- 1 aba: `"1ª MED "` (com espaço no fim), A1:O97, 52 células mescladas, larguras de coluna definidas.
- Logotipo (imagem JPEG), **11 formas** (linhas de assinatura, caixas `____/____/____`, marcadores
  PARCIAL/FINAL), 3 comentários, 1 validação de dados (lista de unidades em C9:C44), impressão a 25%.
- Autor/arquivo: nome de usuário pessoal no campo autor; criado em 2026-11-30.

**Cabeçalho (linhas 1–3)**
| Campo | Célula | Valor | Observação |
|---|---|---|---|
| Título | C1 | PLANILHA DE MEDIÇÃO DE SERVIÇOS CONTRATADOS | identifica o tipo do documento |
| Nº da medição | N1 | 1 | |
| Valor do contrato | I2 | `=D81` → R$ 1.077.412,03 | é só a **mão de obra**; o contrato total é R$ 2.890.000,00 (D83) |
| Pedido | L2 | `-` | vazio |
| CPS | G3/I3 | vazio | |
| Período | L3 | `12/11 - 30/11` | **sem ano** |
| Data da medição | N3 | 27/11/2026 | **anterior ao fim do período** (30/11) |
| Folha | N2 | 1 / 1 | |
| Obra / contratante | — | **ausentes** | só no nome do arquivo (nome do empreendimento) |

**Tabela de itens (linhas 5–44)** — cabeçalho em 3 linhas mescladas:
`ITEM | DISCRIMINAÇÃO | UNID. | PREÇO UNIT. R$ | QTDE TOTAL CONTRATADA | PREÇO TOTAL R$ |`
`QUANTID. ACUMUL. ANTERIOR | QUANTIDADES MEDIDAS NO PERÍODO | QUANTIDADES ACUMULADAS ATUAL | SALDO |`
`VALORES: ACUMULADOS ANTERIOR | NO PERÍODO | ACUMULADOS ATUAL | SALDO`

- **Blocos:** linha 9 `BLOCO A` e linha 27 `BLOCO B` (linhas de grupo, com fórmulas que dão zero).
- **17 serviços por bloco, 34 itens no total.** A numeração recomeça em 1 em cada bloco, então a
  identidade de um item é (bloco, item), não o número.
- Serviços: parede de drywall ST/M70/ST, ST/M70/RU e RU/M70/RU, cada uma em 3 itens (estrutura, 1ª chapa,
  2ª chapa); banda acústica 70; lã de PET; reforços 40/60/70; cantoneira perfurada; shaft 2 faixas
  (estrutura e fechamento).
- Unidades: `m²` e `un`.

**Fórmulas — o que elas revelam**
| Coluna | Fórmula | Leitura |
|---|---|---|
| D (preço unit.) | `=$E$86*0.5`, `*0.25`, `*0.25`; shaft `*0.6`/`*0.4` | o preço vem da **composição**: preço cheio × % de mão de obra × fração da etapa |
| E (qtde contratada) | `=21093.74*0.45` (A) / `*0.55` (B) | quantidade total da obra digitada dentro da fórmula, rateada 45 %/55 % entre blocos |
| F | `=D*E` | contratado = qtde × preço ✔ |
| H (período) | `=E*(40%*4/6+20%*1/6+40%*1/6)` (só itens 1, 4 e 10 do bloco A) | a medição do período é **estimada por pesos de setor**, não medida |
| I, J, K, L, M, N | `H+G`, `E-I`, `G*D`, `D*H`, `I*D`, `J*D` | iguais às regras das Diretrizes ✔ |

**Composição do contrato (linhas 79–95)**
- Material do aço R$ 773.409,18 · material placa R$ 1.039.178,79 · mão de obra `=2890000-(D80+D79)` =
  R$ 1.077.412,03 · total R$ 2.890.000,00.
- Percentuais digitados: 62,72 % (rotulado "MATRIAL DO AÇO", mas é aço + placa) e 37,28 % (mão de obra).
- Tabela de preço cheio (material + MO) por serviço, D86:D95, e preço de mão de obra `=D×$E$81`.

**Observações e NF (linhas 49–72)**
- Rateio: blocos A/B = 45 %/55 %; setores 1/2/3 = 40 %/20 %/40 %.
- Comentários em H10, H13 e H19 trazem **outra** regra de rateio (`20% A1 - 20% A3 - 10% A2 …`).
- "Dados obrigatórios na NF": razão social e endereço do prestador (município em PE),
  valor da medição `=L48`, valor da NF `=I61-I62`.
- Quadro-resumo: esta medição, anteriores, acumuladas; campos de assinatura.

**Inconsistências encontradas (recalculado com a regra das Diretrizes, precisão total)**
| # | Achado | Impacto |
|---|---|---|
| I1 | `N48 = SUM(N9:N43)` e `K/L/M48` param na linha 43; o item 17 do bloco B (linha 44) **não tem** K, L, M e N | **saldo financeiro subestimado em R$ 12.028,67** (planilha R$ 991.649,41; correto R$ 1.003.678,08) |
| I2 | Itens 11–17 do bloco B (linhas 38–44) **não têm fórmula em I** (acumulado atual) | quando H for preenchido, saldo físico e valores ficarão errados |
| I3 | `G42 = G41/5` (acumulado anterior da cantoneira = reforço 70 ÷ 5) | erro de cópia; vai contaminar a 2ª medição |
| I4 | Soma dos itens R$ 1.077.412,08 × mão de obra declarada R$ 1.077.412,03 (G50 = −0,05) | arredondamento do 37,28 % digitado |
| I5 | 10 itens em `un` com quantidade fracionada (ex.: 1.180,35 un de reforço); a contagem manual inicial de 11 incluía 1.001 un, que só parecia fracionado por ruído de ponto flutuante | efeito do rateio 45/55; precisa de regra |
| I6 | Medição do período calculada por pesos de setor, e o comentário traz outros pesos | a quantidade "medida" é uma estimativa com duas fontes conflitantes |
| I7 | Data 27/11 dentro de um período que termina em 30/11; período sem ano | competência ambígua |
| I8 | Obra, contratante e nº do contrato ausentes; "VALOR CONTRATO" mostra só a mão de obra | identificação depende do usuário |
| I9 | Lista de unidades da planilha (`m, m², m³, kg, t, un, vb, cj, h, mês, l, pt`) × enum do sistema (`M2, ML, M3, UN, KG, HORA, PECA`) | `t, vb, cj, mês, l, pt` não existem no sistema |

**Totais do período (1ª medição):** R$ 73.734,00 (itens 1, 4 e 10 do bloco A).
**Arredondamento:** com preço em 2 casas (como o banco guarda hoje, `numeric(10,2)`), o contratado vira
R$ 1.077.761,04 (+R$ 348,96) e o período R$ 73.763,95 (+R$ 29,95). Ver decisão D5.

### 2.2 NFS-e nº 12 (PDF, DANFSe v2.0 — padrão nacional)

PDF com **texto nativo** (não precisa de OCR). Campos:

| Campo | Valor |
|---|---|
| Chave de acesso | 50 caracteres (registrada só na cópia fora do Git) |
| Número / série DPS | 12 / 70000 |
| Competência / emissão | 09/12/2026 / 09/12/2026 11:50:09 |
| Situação / finalidade | NFS-e gerada / regular |
| Prestador | razão social, CNPJ e inscrição municipal do prestador · Recife/PE · Simples Nacional (ME) |
| Tomador | razão social e CNPJ de uma construtora (terceiro) · Recife/PE |
| Local da prestação | município em AL |
| Código de tributação | 07.02.02 · NBS 1.0101.11.00 |
| Descrição | "Mão de obra para execução de alvenaria, reboco, chapisco assentamento cerâmico NUMERO DO PEDIDO:<nº>" |
| Pedido | número de 5 dígitos (dentro da descrição) |
| Código da obra | código do tomador no formato `NNNNNNNNNN/NN` (em "Informações complementares") |
| Valor do serviço / líquido | R$ 57.683,76 / R$ 57.683,76 |
| ISSQN | operação tributável, não retido, sem valor apurado |
| Retenções | nenhuma · alíquota Simples 8,00 % |

**Validação cruzada da chave:** código do município (Recife), CNPJ do prestador, número 12 e AAMM 2612
batem com o corpo do documento. Os 9 caracteres finais trazem letras (`NXXS`): a confirmar no leiaute
oficial antes de usar como validação rígida.

**Achados**
- "VALOR LÍQUIDO + IBS/CBS" = R$ 0,00 enquanto o líquido é R$ 57.683,76 (campo da reforma tributária vazio):
  o parser deve usar o líquido, não esse campo.
- Telefone `(81) 9999-9999` e e-mail genérico sugerem dados de teste; os CNPJs podem ser reais (decisão D8).
- **Esta NF não corresponde à planilha:** outro serviço (alvenaria × drywall), outro valor (R$ 57.683,76 ×
  R$ 73.734,00), outro local (município em AL × município em PE), pedido preenchido × pedido vazio, razão social
  do prestador diferente entre a NF e a planilha ("… ENGENHARIA LTDA" × "… LTDA"). A associação automática **deve** falhar e pedir
  confirmação. Isso é o comportamento correto e vira teste.

### 2.3 `Diretrizes_Aplicativo_Gestao_de_Obras.pdf` (5 páginas)

Pontos que afetam a pipeline e o gerador:
1. Estrutura de local personalizável: obra → torre → pavimento → apartamento, ou condomínio → casa.
2. Importação de contratos/propostas (Opção A automática com revisão; Opção B manual); aditivos com histórico.
3. Boletim de medição com as regras de cálculo (as mesmas fórmulas da planilha); acumulado anterior considera
   **todas** as medições anteriores.
4. Preço ao cliente × preço de produção (exemplo da pintura R$ 30 × R$ 12), margem por serviço.
5. Lançamento de campo pelo **encarregado**; conferência e aprovação; produção ≠ faturamento no mesmo período.
6. 11 categorias de custo, por obra e competência.
7. Perfis: Administrador/Gestor, Engenharia, **Encarregado**, **RH**, Financeiro (o encarregado não vê valores).
8. Separação: produção executada / aprovada / medição do cliente / faturamento / recebimento / custo
   incorrido / custo pago.
9. Prioridade: Fase 1 MVP = obras, contratos, serviços, locais e boletins. "A arquitetura do banco deve
   contemplar todos os módulos desde o início."

---

## 3. Mapeamento dos dados — planilha BM Tech Norte

| Origem | Destino proposto | Regra |
|---|---|---|
| nome do arquivo (empreendimento) | `obra.nome` (**sugestão, confiança baixa**) | o usuário confirma ou escolhe obra existente |
| contratante | `cliente` | ausente → usuário escolhe |
| I2 / D81 | `contrato.valor_mao_obra` | não é o valor global |
| D79, D80, D83, E79, E81 | `contrato_composicao` (material aço, material placa, MO, total, %) | guardado como composição; **não** vira custo nem preço de venda |
| `BLOCO A`/`BLOCO B` | `local` (tipo `bloco`), filho da obra | hierarquia preservada |
| rateio 45/55 e setores 40/20/40 (A56) | `contrato.observacao` + alerta | não é convertido em regra automática |
| B (discriminação) | `contrato_item.descricao` + sugestão de `catalogo_servico` | 17 serviços distintos; nunca agrupar por semelhança |
| A (item) | `contrato_item.codigo_origem` | único por (contrato, local) |
| C | `contrato_item.unidade` | normalizada (`m²`→`M2`, `un`→`UN`) |
| D | `contrato_item.preco_unitario` | precisão da origem (D5) |
| E | `contrato_item.quantidade_contratada` | |
| F, I, J, K, L, M, N, totais | **não importados** | recalculados pelo sistema e comparados (divergência vira alerta) |
| G | `boletim_item.qtd_acumulada_anterior` | na 1ª medição deve ser 0 |
| H | `boletim_item.qtd_periodo` | com alerta "quantidade estimada por fórmula" |
| N1, L3, N3 | `boletim_medicao.numero`, `periodo_inicio/fim`, `data` | ano do período a confirmar |
| D86:D95 | `contrato_item_composicao.preco_cheio` | informativo |
| H55–I63 | `boletim_medicao.dados_nf` (JSON) | só referência; **não** cria documento fiscal |

Cada valor extraído carrega a origem: `{arquivo_id, aba, celula, formula, valor_em_cache}`.

## 4. Mapeamento dos dados — NFS-e

| Campo | Destino | Associação |
|---|---|---|
| chave, número, série, emissão, competência, situação | `documento_fiscal` | chave única por empresa (duplicidade) |
| prestador CNPJ | deve ser a **própria empresa** (`empresa.cnpj`) | se diferente → bloqueia (nota de terceiro = despesa, fluxo futuro) |
| tomador CNPJ / razão social | `cliente` (por CNPJ) | sem match → sugere criar cliente, com confirmação |
| código da obra do tomador | `obra.codigo_cliente` / `contrato.codigo_obra_cliente` | sem match → pergunta |
| pedido | `contrato.numero_pedido` | sem match → pergunta |
| descrição, código de tributação, NBS, local da prestação | `documento_fiscal` | texto livre |
| valor do serviço, líquido, retenções, alíquota | `documento_fiscal` (valores) | sempre revisão explícita |
| — | `faturamento` | NF **nunca** cria nem aprova boletim/medição; vínculo NF↔boletim é opcional e manual |

## 5. Relação com os módulos existentes

| Módulo atual | Relação |
|---|---|
| Autenticação/empresa (Sprint 2) | reaproveitado sem mudança; empresa vem da sessão |
| `obra` | destino; ganha `codigo_cliente` e vínculo com `cliente` |
| `servico` (por obra, `valor_pagamento`/`valor_cobranca`) | continua como serviço **operacional** da obra (produção do funcionário). Passa a poder apontar para `catalogo_servico` e `contrato_item` |
| `medicao` | é **produção do funcionário**, não medição do cliente. A importação **não** grava aqui |
| `pagamento` | intocado; importação nunca cria pagamento |
| Matriz de permissões | ganha ações novas (seção 9) |
| api-client / contracts | ganham os novos contratos |

---

## 6. Arquitetura proposta

### 6.1 Princípios
1. **Extração ≠ decisão.** Parsers só extraem; nada vai para tabelas de domínio sem revisão aprovada.
2. **Modelo canônico único.** Todo parser produz o mesmo `DocumentoExtraido`; classificador e mapeador não
   conhecem formatos.
3. **O sistema recalcula.** Fórmulas da origem servem para comparação, nunca como regra.
4. **A importação grava pelos mesmos serviços de domínio** que a interface usa (mesmas validações, triggers e
   permissões). Nenhum atalho direto às tabelas.
5. **Rastreabilidade:** todo registro criado guarda `importacao_id` e a referência de origem.

### 6.2 Importação (pacote novo `packages/importacao`, puro TypeScript, sem I/O de rede)

```
upload ──► Import Manager (API) ──► File Storage (bucket privado: <empresa_id>/importacoes/<id>/arquivo)
                │
                ▼  job (tabela importacao_job; worker no próprio processo da API no MVP)
        Detector de formato (assinatura binária + extensão + MIME; rejeita macro/criptografado)
                │
     ┌──────────┼───────────────┬───────────────┐
  Planilha   Numbers          CSV            PDF (texto) ──► OCR (só se não houver texto; Sprint E)
  (xlsx/xls)  (conversão)
     └──────────┴───────┬───────┴───────────────┘
                        ▼
              DocumentoExtraido { abas[], tabelas[], celulas{valor, formula, cache, mescla, formato}, texto[] }
                        ▼
              Classificador (1) assinaturas de documento (boletim, NFS-e, modelo de proposta…)
                            (2) dicionário de cabeçalhos/sinônimos  (3) IA opcional só p/ rótulos
                        ▼
              Mapeador ──► PropostaImportacao { registros[], destino, campos, origem, confianca }
                        ▼
              Validação (recalcula, unidades, datas, regras RN) + Detector de duplicidade
                        ▼
              Revisão humana (web/mobile) ──► aprovação explícita
                        ▼
              Processador: transação única via serviços de domínio ──► Histórico + auditoria
```

### 6.3 Exportação (pacote `packages/propostas` + worker de PDF)

```
Catálogo de serviços ──► Montador de proposta (itens congelados: descrição, unidade, preço, qtde)
Modelo (xlsx original + mapeamento aprovado, versionado) ──┘
                        ▼
              Gerador de planilha (ADR-012): copia o pacote original e reescreve SÓ as células mapeadas
              (valores + caches de fórmula calculados pelo sistema); demais partes intactas
                        ▼
              Gerador de PDF: LibreOffice headless em worker isolado (sem rede) — Entrega D
                        ▼
              Arquivo emitido (imutável, hash) + histórico da proposta
```

### 6.4 Limitação técnica comprovada (decisão D6)
Teste de ida e volta da planilha real com **ExcelJS 4** (2026-12-10): o logotipo, as 52 mesclas, os
comentários e a impressão foram mantidos; **as 11 formas foram perdidas** (linhas de assinatura, caixas de
data, PARCIAL/FINAL) e a validação de dados saiu **duplicada**. Por isso o gerador não deve "abrir e
salvar" o arquivo com uma biblioteca: deve editar o XML das células mapeadas dentro do pacote original.

Consequências:
- **Linhas fixas:** se o modelo tem N linhas de itens e a proposta cabe nelas, a fidelidade é total.
- **Linhas a mais:** inserir linhas exige deslocar mesclas, fórmulas, âncoras de desenho, validações e
  área de impressão. Fica para uma segunda etapa, com testes por modelo. Até lá, se não couber, a geração
  avisa antes de exportar, como pede o briefing.
- **Recalcular:** o sistema grava o valor calculado no cache de cada fórmula e marca o recálculo ao abrir
  (`fullCalcOnLoad`), para que pré-visualizações e PDF mostrem números certos.
- **PDF idêntico** só com LibreOffice (servidor com ~500 MB a mais). Alternativa barata: PDF próprio, com
  layout do Brain Master (não idêntico ao modelo).
- **Numbers:** sem preservação visual. Leitura de valores por conversão (biblioteca a validar na Entrega B).
  Para modelos de proposta, só `.xlsx`.
- **`.xls` (binário antigo):** leitura de valores sim; como modelo de proposta, não (pedir `.xlsx`).

---

## 7. Banco de dados (migrations novas, nomes no padrão atual: singular, snake_case)

**Domínio (alvo da importação — hoje inexistente)**
| Tabela | Campos principais |
|---|---|
| `cliente` | empresa_id, razao_social, nome_fantasia, cnpj (único por empresa), endereco, ativo |
| `contrato` | empresa_id, obra_id, cliente_id, numero, numero_pedido, codigo_obra_cliente, valor_global, valor_mao_obra, data_inicio/fim, status, observacao |
| `contrato_composicao` | contrato_id, componente (`material`,`mao_obra`,`outro`), descricao, valor, percentual |
| `local` | empresa_id, obra_id, pai_id, tipo (`bloco`,`torre`,`pavimento`,`unidade`,`setor`,`casa`,`outro`), nome, ordem |
| `unidade_medida` | codigo, descricao (substitui o CHECK fixo; inclui t, vb, cj, mês, l, pt) |
| `catalogo_servico` | empresa_id, nome, descricao, categoria, unidade, ativo |
| `catalogo_servico_preco` | catalogo_servico_id, preco_venda, custo_producao, valor_funcionario, vigente_desde, criado_por (histórico; nunca UPDATE) |
| `catalogo_servico_composicao` | catalogo_servico_id, tipo (`material`,`mao_obra`), descricao, valor/percentual |
| `contrato_item` | contrato_id, local_id, catalogo_servico_id?, codigo_origem, descricao, unidade, quantidade_contratada, preco_unitario |
| `boletim_medicao` | empresa_id, contrato_id, numero, periodo_inicio, periodo_fim, data, status (`rascunho`,`enviado`,`aprovado_cliente`,`cancelado`), importacao_id |
| `boletim_item` | boletim_id, contrato_item_id, qtd_periodo (acumulados calculados, não digitados) |
| `documento_fiscal` | empresa_id, tipo (`nfse`), chave (única por empresa), numero, serie, emissao, competencia, prestador_cnpj, tomador_cnpj, cliente_id?, obra_id?, contrato_id?, descricao, valor_servico, valor_liquido, retencoes (jsonb), dados_originais (jsonb), importacao_id |
| `faturamento` | empresa_id, documento_fiscal_id, boletim_id?, valor, competencia, status |

**Importação**
| Tabela | Uso |
|---|---|
| `arquivo` | empresa_id, nome_original, mime, tamanho, sha256 (único por empresa+finalidade), caminho_storage, enviado_por |
| `importacao` | empresa_id, arquivo_id, tipo_detectado, tipo_confirmado, status (`recebido`,`processando`,`em_revisao`,`aprovado`,`importado`,`erro`,`descartado`), criado_por, aprovado_por, totais (jsonb) |
| `importacao_registro` | importacao_id, destino, acao (`criar`,`atualizar`,`ignorar`), dados (jsonb), origem (jsonb), confianca, alertas (jsonb), decisao_usuario, registro_destino_id |
| `importacao_mapeamento_memoria` | empresa_id, rotulo_normalizado, campo_destino (aprende com as correções do usuário) |

**Propostas**
| Tabela | Uso |
|---|---|
| `modelo_proposta` | empresa_id, cliente_id, nome, descricao, status (ativo/arquivado) |
| `modelo_proposta_versao` | modelo_id, versao, arquivo_id, mapeamento (jsonb: célula/coluna → campo), area_itens, linhas_disponiveis, aprovado_por/em (imutável depois de aprovada) |
| `proposta` | empresa_id, cliente_id, obra_id?, modelo_versao_id, numero, versao, origem_id (duplicação), status (8 estados do briefing), criado_por, aprovado_por, emitido_por/em |
| `proposta_item` | proposta_id, catalogo_servico_id?, descricao, unidade, quantidade, preco_venda (congelados) + **custo_producao em coluna separada, nunca exportada** |
| `proposta_arquivo` | proposta_id, formato (xlsx/pdf), arquivo_id, sha256 |
| `proposta_evento` | proposta_id, evento (criou, editou, aprovou, emitiu, exportou, enviou…), usuario_id, em |

**Regras no banco:** RLS por `empresa_id` em todas; triggers de imutabilidade em `proposta_item`/`proposta`
após `emitida`, em `modelo_proposta_versao` após aprovada e em `catalogo_servico_preco`; bucket do Storage
privado com política por prefixo `<empresa_id>/`; colunas de custo fora das views lidas por perfis sem
`custos.ver`.

## 8. API (Fastify, módulos novos)

| Endpoint | Ação na matriz |
|---|---|
| `POST /importacoes` (multipart, 1..N arquivos) · `GET /importacoes` · `GET /importacoes/:id` | `importacao.enviar` / `importacao.ver` |
| `GET /importacoes/:id/registros` · `PATCH /importacoes/:id/registros/:rid` (corrigir mapeamento/decisão) | `importacao.revisar` |
| `POST /importacoes/:id/aprovar` (exige `confirmo_valores_financeiros: true` quando houver) · `POST /importacoes/:id/descartar` | `importacao.aprovar` (+ ação do destino) |
| `GET /importacoes/:id/arquivo` (URL assinada curta) | `importacao.ver` |
| `GET/POST/PATCH /catalogo-servicos`, `POST /catalogo-servicos/:id/precos` | `catalogo.ver` / `catalogo.gerenciar` / `custos.ver` |
| `GET/POST /clientes` | `clientes.ver` / `clientes.gerenciar` |
| `GET/POST /modelos-proposta`, `POST /modelos-proposta/:id/versoes` (upload + interpretação), `PATCH …/versoes/:v/mapeamento`, `POST …/versoes/:v/aprovar` | `modelos.gerenciar` |
| `GET/POST/PATCH /propostas`, `POST /propostas/:id/duplicar`, `POST /propostas/:id/status`, `GET /propostas/:id/previa`, `POST /propostas/:id/exportar?formato=xlsx\|pdf` | `propostas.*` |
| `GET /documentos-fiscais` | `fiscal.ver` |

Limites: 20 MB por arquivo, 10 arquivos por envio, 50.000 células por aba, 100 páginas por PDF; tempo
máximo por job; descompressão com limite (contra zip bomb); `.xlsm`, `.xlsb`, arquivos criptografados e PDFs
com JavaScript são rejeitados; logs sem conteúdo do arquivo (só id, hash, tipo e contagens).

## 9. Permissões (proposta; matriz atual tem 5 perfis)

| Ação | GESTOR | ENGENHEIRO | FINANCEIRO | COMPRAS | FUNCIONARIO |
|---|---|---|---|---|---|
| importação de contrato/boletim | empresa | obras vinculadas (sem preço? ver D3) | — | — | — |
| importação de documento fiscal | empresa | — | empresa | — | — |
| importação de compras/materiais (futuro) | empresa | — | — | obras vinculadas | — |
| catálogo: ver preço de venda | empresa | — | empresa | — | — |
| catálogo: ver custo/margem (`custos.ver`) | empresa | — | empresa | — | — |
| modelos de proposta | empresa | — | — | — | — |
| propostas: criar/editar | empresa | obras vinculadas (D3) | — | — | — |
| propostas: aprovar internamente / emitir | empresa | — | — | — | — |

## 10. Web e mobile

- **Web:** dois itens de menu novos, "Central de Importação" (enviar · processamento · revisão ·
  confirmação · resultado · histórico) e "Propostas Comerciais" (visão geral · catálogo · biblioteca de
  modelos · criar · prévia · exportação). Usa o design system atual; revisão em tabela no desktop.
- **Mobile:** histórico, revisão em cartões (um registro por cartão, campos com alerta primeiro),
  aprovação, consulta de propostas e catálogo. Upload pelo seletor de documentos do aparelho. Configuração de
  mapeamento de modelo fica só no web (tela grande, muitas células).
- **Modo demo:** as duas áreas com dados fictícios em `packages/demo`, como as demais.

## 11. IA e OCR

- **Primeiro determinístico:** assinaturas de documento (ex.: "PLANILHA DE MEDIÇÃO", "DANFSe"), dicionário de
  sinônimos de cabeçalho (`QTDE`, `QUANTID.`, `UNID.`, `UND`, `PREÇO UNIT.`), detecção de linha de grupo
  (`BLOCO X`, linha sem unidade/quantidade), memória de correções por empresa. Resolve os dois documentos
  reais sem IA.
- **IA opcional (Claude), atrás de chave e decisão D4:** recebe **só rótulos e estrutura** (cabeçalhos,
  posições, tipos), nunca valores, CNPJs ou nomes. Devolve sugestões com confiança; nunca valores. Toda
  sugestão de IA aparece marcada na revisão.
- **OCR:** nenhum dos documentos precisa. Fica para a Sprint E (Tesseract em worker), acionado só quando
  o PDF não tem camada de texto. Resultado de OCR sempre com confiança baixa e revisão obrigatória.

## 12. Divergências e decisões necessárias ANTES de implementar

| # | Divergência | Recomendação |
|---|---|---|
| **D1** | Os destinos da importação (cliente, contrato, item, bloco, boletim, NF, faturamento, catálogo) **não existem**. O plano previa Obras → Serviços → Medições → Financeiro. | Criar primeiro o **núcleo contratual** (seção 7, domínio) como sprint própria; a pipeline grava por ele. Extração + revisão (sem gravar) podem andar em paralelo. |
| **D2** | `medicao` no sistema = produção do funcionário; a planilha é **medição do cliente**. | Entidade nova `boletim_medicao`; não reutilizar `medicao`. |
| **D3** | Briefing fala de **Encarregado** e **RH**; o sistema tem 5 perfis sem eles. | Não criar perfis agora. Encarregado ≈ FUNCIONARIO/ENGENHEIRO conforme o caso; registrar como decisão de produto futura. Confirmar se ENGENHEIRO pode importar contrato/proposta com preços. |
| **D4** | IA envia dados de clientes a um provedor externo (LGPD, custo, chave). Não há IA no projeto. | MVP sem IA. Depois, IA só com rótulos, atrás de configuração por empresa. |
| **D5** | Banco guarda preço e quantidade com 2 casas; a planilha usa precisão total (diferença de R$ 348,96 no contrato). | Preço unitário e quantidade em `numeric(18,6)`; valores monetários arredondados a centavo **por linha** e somados. Confirmar com o cliente qual arredondamento o boletim dele usa. |
| **D6** | "Aparência praticamente igual" é incompatível com abrir e salvar por biblioteca (perda comprovada das formas). | ADR-012: edição do XML original; linhas fixas na 1ª versão; PDF idêntico exige LibreOffice no servidor. |
| **D7** | Não recebemos **nenhum modelo de proposta** de cliente. | Pedir os 5 modelos reais; até lá, testes com 5 modelos sintéticos que eu monto. |
| **D8** | Os documentos reais (CNPJs, valores) seriam versionados como fixtures; o repositório vai para o GitHub. | Originais fora do Git (`~/Brain Master/fixtures-reais/`, caminho por variável de ambiente; testes pulam se ausentes) + cópias **anonimizadas** versionadas com a mesma estrutura e fórmulas. |
| **D9** | A medição do período da planilha é estimada por pesos de setor, com dois conjuntos de pesos (fórmula × comentário). | Importar a quantidade como está, com alerta "estimada"; perguntar ao cliente se setor deve virar nível de local. |
| **D10** | Processamento assíncrono precisa de um worker; o hosting ainda não foi escolhido e a API está fora do ar. | Fila em tabela do Postgres processada pela própria API no MVP; worker separado (LibreOffice/OCR) quando houver hosting. |

## 13. Riscos técnicos

| Risco | Mitigação |
|---|---|
| Fidelidade do Excel gerado (formas, inserção de linhas) | ADR-012; teste de ida e volta por modelo (compara todas as partes do pacote) |
| Planilhas com erros de fórmula (I1–I3) importadas como verdade | recálculo obrigatório + alerta de divergência por célula |
| Associação errada de NF a obra/contrato | associação só sugerida; confirmação explícita; testes com a NF real que não casa |
| Arquivos maliciosos (zip bomb, macro, XXE, PDF com JS) | detecção por assinatura, limites de descompressão, parser XML sem entidades externas, PDF parseado sem execução |
| Vazamento entre empresas por Storage | caminho com `empresa_id`, política no bucket, URL assinada curta, teste A×B |
| Custo interno vazando para proposta | custo em coluna/tabela separada; o gerador só lê campos `exportavel`; teste que procura o custo no XML gerado |
| Escopo muito grande | entregas pequenas com critério de pronto (seção 15) |

## 14. Estimativa de complexidade

| Bloco | Tamanho | Observação |
|---|---|---|
| Núcleo contratual (cliente, contrato, local, itens, boletim, unidades, catálogo, NF) | G | migrations, RLS, pgTAP, serviços de domínio, telas mínimas |
| B — extração + classificação + revisão (planilha) | G | parser xlsx/csv, modelo canônico, recálculo, telas de revisão |
| C — persistência transacional, duplicidade, histórico | M | depende do núcleo |
| D — NFS-e | M | parser de texto do DANFSe + associação |
| Catálogo + biblioteca de modelos + mapeamento | G | interpretação de modelo + tela de mapeamento |
| Gerador xlsx (ADR-012) + PDF | G | edição de XML, testes de fidelidade, worker LibreOffice |
| Numbers, OCR, IA, inserção de linhas | M cada | Sprint E |

## 15. Plano de execução proposto

| Ordem | Entrega | Pronto quando |
|---|---|---|
| 0 | **A — esta análise** | ✅ documento + ADR-011/012 propostos + spike de fidelidade |
| 1 | **B1 — extração sem gravação**: `packages/importacao` (detector, parser xlsx/csv, `DocumentoExtraido`, classificador determinístico, recálculo) | testes do Caso A passam com a planilha real e a anonimizada (abas, 2 blocos, 34 itens, unidades, preços, quantidades, fórmulas, I1–I9 detectados) |
| 2 | **Núcleo contratual** (D1) | migrations + RLS + pgTAP + serviços de domínio + isolamento A×B |
| 3 | **B2/C — upload, revisão, aprovação e importação transacional** | importação da planilha cria obra/contrato/blocos/itens/boletim em transação; reimportar o mesmo hash é detectado; erro no meio não deixa resto |
| 4 | **D — NFS-e** | Caso B passa; NF real não se associa sozinha à obra da planilha |
| 5 | **Catálogo + modelos** | 5 modelos (sintéticos ou reais) mapeados e versionados |
| 6 | **Gerador de propostas** (xlsx por ADR-012, depois PDF) | ida e volta sem perda de partes; custo ausente do arquivo; duplicação preserva versões |
| 7 | **E — evolução** | Numbers, OCR, IA, inserção de linhas, lote |

Restrições mantidas: sem push, merge ou deploy; sem produção; sem mudança na autenticação.

---

## 16. Decisões da usuária e Entrega B1 (2026-12-10)

### Decisões
| # | Decisão |
|---|---|
| D1 | **Extração primeiro**: B1 sem gravação; depois núcleo contratual; depois gravação |
| D4 | **Sem IA no MVP** |
| D5 | ~~6 casas~~ → **preço 10 casas, quantidade 6, centavo por linha** (revisada em 2026-12-10; ver seção 17) |
| D8 | **Originais fora do Git** (`~/Brain Master/fixtures-reais/`) + cópia anônima versionada |

### Entrega B1 — `codigo/packages/importacao` (sem gravação)
- Detector por conteúdo, leitor de ZIP/XML/xlsx próprios, CSV, classificador, extrator de boletim,
  recálculo, registros sugeridos. Detalhes técnicos: `codigo/packages/importacao/CONTEXT.md`.
- **Troca em relação ao plano:** o ExcelJS foi descartado também para LEITURA, porque traz `unzipper`
  (alerta alto de zip slip) e `uuid` (moderado). Única dependência nova: `saxes` (+ `xmlchars`), sem alertas.
- Testes: 61 com a cópia anônima + 1 com o arquivo real (fora do Git); turbo 21/21; prova de mutação
  (limite de compressão, recusa de macro, cobertura do total) detectada pelos testes.
- Todas as inconsistências I1–I9 são detectadas com a célula de origem. Correção: são **10** itens `un`
  fracionados, não 11 (1.820 × 0,55 = 1.001 só parecia fracionado por ruído de ponto flutuante).

### Achado sobre D5 (decisão a revisar)
| Arquivo real | Preço 6 casas | Preço 10 casas | Planilha |
|---|---|---|---|
| Valor do período | R$ 73.734,01 | R$ 73.734,00 | R$ 73.734,00 |
| Valor contratado (soma das linhas) | R$ 1.077.412,10 | R$ 1.077.412,07 | R$ 1.077.412,08 (soma sem arredondar) |

Os preços desta planilha vêm da composição e têm ~10 casas. Com 6 casas o período sai 1 centavo acima.
Com 10 casas, cada linha bate com a planilha e o total é a soma das linhas impressas. O total da planilha
(R$ ...,08) difere em 1 centavo da soma das linhas que ela mesma imprime (R$ ...,07) porque soma valores
sem arredondar: nenhuma regra "centavo por linha" reproduz esse total. Recomendação: **preço unitário com
10 casas** (`numeric(20,10)`), quantidades com 6.

---

## 17. Precisão revisada + núcleo contratual + integração (2026-12-10, continuação)

- **Precisão:** preço 10 casas, quantidade 6, dinheiro 2. Com 10 casas o período real bate (R$ 73.734,00) e as
  34 linhas batem ao centavo; a tolerância de 1 centavo por linha escondia um erro real com 6 casas
  (item 1 da cópia anônima: ,76 × ,75 correto). A diferença de R$ 0,01 restante no total contratado é da
  planilha (F48 soma valores sem arredondar) e vira o alerta `DIFERENCA_DE_ARREDONDAMENTO`.
- **Núcleo contratual, segurança e integração:** `docs/NUCLEO_CONTRATUAL.md`.
- **Revisão de dados reais:** este documento tinha CNPJs, chave da NF, endereço, pedido e código de obra
  reais; foram trocados por descrições. A versão completa ficou fora do Git (ver aviso no topo).

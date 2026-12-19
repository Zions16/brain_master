# CONTEXT — @brain-master/importacao (Central de Importação)

## LEIA PRIMEIRO (ADR-011 · Entrega B1, 2026-12-10)
- Pacote **puro**: sem rede, sem banco, sem gravação. Recebe bytes e devolve análise + registros SUGERIDOS.
  Quem grava (Entrega C) é a API, pelos serviços de domínio, depois da aprovação explícita do usuário.
- Fluxo: `detectarFormato` → `lerXlsx`/`lerCsv` → `DocumentoExtraido` → `classificar` → `extrairBoletim`
  → `validarBoletim` (recálculo) → `mapearBoletim` (registros). Entrada única: `analisarArquivo`.
- Fórmulas da planilha **nunca** são regra: o sistema recalcula (Diretrizes, item 4) e alerta divergências.
- Toda informação carrega a origem (aba + célula/linha + fórmula).
- Sem IA (decisão D4). Classificação por regras e dicionário de cabeçalhos.

## Segurança (arquivos de terceiros)
- Leitor de .xlsx PRÓPRIO (`parsers/xlsx.ts`). **Não usar ExcelJS**: traz `unzipper` (zip slip, alto) e
  `uuid` (moderado), e ao salvar perde as formas do arquivo (ADR-012).
- ZIP (`seguranca/zip.ts`): em memória, limites conferidos no diretório central antes de descompactar
  (2.000 partes, 200 MB no total, 100 MB por parte, taxa ≤ 200), tamanho declarado imposto na
  descompressão, ZIP64/senha/`..` recusados.
- XML (`xml.ts`, saxes): DOCTYPE recusado (XXE e billion laughs), limite de elementos.
- Detector por assinatura binária; `.xlsm`/`.xlsb` recusados; `.xls`, Numbers e PDF ainda não extraídos.
- Limites: 20 MB por arquivo, 50.000 células por aba.

## Decimais (decisão D1 revisada, 2026-12-10)
- Preço unitário 10 casas (`Preco10`, tipo marcado: não se mistura com quantidade), quantidade 6 (`Dec6`),
  dinheiro em centavos. Valor da linha arredondado UMA vez (meio para longe do zero); totais = soma das linhas.
  Transporte sempre em **string** ("21.0951107480"), nunca float. Banco: `numeric(20,10)`/`(18,6)`/`(16,2)`.
- Cálculo por linha comparado com a planilha com tolerância ZERO. Total da planilha que difere da soma das
  linhas por arredondamento → alerta `DIFERENCA_DE_ARREDONDAMENTO` (nunca igualado em silêncio).

## Testes
- `npm test` neste pacote. Fixture versionada: `test/fixtures/boletim-exemplo-anonimo.xlsx`
  (cópia anônima da planilha real; valores × 1,25; mesmas fórmulas, mesclas, formas e comentários).
- Arquivo real (fora do Git, decisão D8): `BM_FIXTURES_REAIS="$HOME/Brain Master/fixtures-reais" npm test`.
  O script de anonimização também fica lá (contém os nomes reais).

## Armadilhas
- Fórmulas compartilhadas (`<f t="shared">`): só a mestre tem o texto; as demais são traduzidas em
  `referencias.ts`. Testar com `$`, funções como LOG10 e literais de texto.
- Ruído de ponto flutuante: `1820*0.55` = `1001.0000000000001` no cache do Excel. Sempre passar por `dec6`.
- Cabeçalho em várias linhas mescladas: o rótulo de GRUPO (mescla com mais de uma coluna) decide
  quantidade × valor; o SUBRÓTULO decide a etapa (anterior/período/acumulado/saldo).

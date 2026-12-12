// Caso A — boletim de medição (cópia anônima da planilha BM Tech Norte; valores × 1,25, mesmas fórmulas).
// Todos os números esperados foram conferidos de forma independente (Python + Decimal) antes de fixados.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { analisarArquivo, type Alerta, type ResultadoAnalise } from '../src'

const NOME = 'boletim-exemplo-anonimo.xlsx'
const bytes = readFileSync(join(__dirname, 'fixtures', NOME))
let r: ResultadoAnalise

beforeAll(() => {
  r = analisarArquivo({ bytes, nome: NOME, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
})

const alertas = (codigo: string): Alerta[] => r.alertas.filter((a) => a.codigo === codigo)

describe('identificação', () => {
  it('reconhece um boletim de medição com confiança alta', () => {
    expect(r.aceito).toBe(true)
    expect(r.arquivo).toMatchObject({ formato: 'xlsx', tamanho: bytes.byteLength })
    expect(r.arquivo.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(r.classificacao).toMatchObject({ tipo: 'boletim_medicao', confianca: 'alta', aba: '1ª MED ' })
    expect(r.abas[0]).toMatchObject({ mesclas: 52, comentarios: 3, temDesenhos: true })
  })

  it('mapeia as 14 colunas do cabeçalho de 4 linhas mescladas', () => {
    const mapa = Object.fromEntries((r.boletim?.colunas ?? []).map((c) => [c.letra, c.campo]))
    expect(mapa).toEqual({
      A: 'item',
      B: 'descricao',
      C: 'unidade',
      D: 'preco_unitario',
      E: 'quantidade_contratada',
      F: 'valor_contratado',
      G: 'qtd_acumulada_anterior',
      H: 'qtd_periodo',
      I: 'qtd_acumulada_atual',
      J: 'saldo_fisico',
      K: 'valor_acumulado_anterior',
      L: 'valor_periodo',
      M: 'valor_acumulado_atual',
      N: 'saldo_financeiro',
    })
    expect(r.boletim?.linhasCabecalho).toEqual({ inicio: 5, fim: 8 })
  })

  it('lê o cabeçalho do documento com a célula de origem', () => {
    const cab = r.boletim?.cabecalho
    expect(cab?.numero_medicao).toMatchObject({ valor: 1, ref: 'N1' })
    expect(cab?.periodo).toMatchObject({ valor: '12/11 - 30/11', ref: 'L3' })
    expect(cab?.valor_contrato).toMatchObject({ ref: 'I2', formula: 'D81' })
    expect(cab?.pedido).toBeUndefined() // "-" na planilha = ausente
    expect(cab?.obra).toBeUndefined()
    expect(cab?.contratante).toBeUndefined()
    expect(r.validacao?.dataMedicao).toBe('2026-11-27')
    expect(r.validacao?.periodo).toEqual({ inicio: '2026-11-12', fim: '2026-11-30', anoInferido: true })
  })
})

describe('hierarquia obra → contrato → bloco → serviço', () => {
  it('2 blocos e 17 serviços em cada um, numeração recomeçando', () => {
    expect(r.boletim?.locais.map((l) => [l.nome, l.tipo, l.ref])).toEqual([
      ['BLOCO A', 'bloco', 'B9'],
      ['BLOCO B', 'bloco', 'B27'],
    ])
    const itens = r.validacao?.itens ?? []
    expect(itens).toHaveLength(34)
    for (const bloco of ['BLOCO A', 'BLOCO B']) {
      const doBloco = itens.filter((i) => i.local === bloco)
      expect(doBloco.map((i) => i.codigo)).toEqual(Array.from({ length: 17 }, (_, k) => String(k + 1)))
    }
  })

  it('não agrupa serviços parecidos: as 3 etapas do drywall continuam itens distintos', () => {
    const descricoes = (r.validacao?.itens ?? []).filter((i) => i.local === 'BLOCO A').map((i) => i.descricao)
    expect(new Set(descricoes).size).toBe(17)
    expect(descricoes.slice(0, 3)).toEqual([
      'FORN. E INST. DE PAREDE DE DRYWALL ST/M70/ST ESTRUTURA',
      'FORN. E INST. DE PAREDE DE DRYWALL ST/M70/ST 1º CHAPA',
      'FORN. E INST. DE PAREDE DE DRYWALL ST/M70/ST 2º CHAPA',
    ])
  })

  it('unidades normalizadas', () => {
    const itens = r.validacao?.itens ?? []
    expect(itens.filter((i) => i.unidade.codigo === 'M2')).toHaveLength(22)
    expect(itens.filter((i) => i.unidade.codigo === 'UN')).toHaveLength(12)
    expect(itens.every((i) => i.unidade.cadastradaNoSistema)).toBe(true)
  })
})

describe('preços, quantidades e recálculo pelo sistema', () => {
  it('extrai preço (10 casas) e quantidades (6 casas) do 1º item', () => {
    const i = r.validacao?.itens[0]
    expect(i).toMatchObject({
      linha: 10,
      local: 'BLOCO A',
      codigo: '1',
      precoUnitario: '21.0951107480',
      quantidadeContratada: '9493.373000',
      qtdAcumuladaAnterior: '0.000000',
      qtdPeriodo: '3480.903433',
    })
    expect(i?.calculado).toMatchObject({
      // F10 = 200.263,754807…; com preço de 6 casas o sistema dava ,76 (a tolerância antiga de 1 centavo escondia)
      valorContratado: '200263.75',
      qtdAcumuladaAtual: '3480.903433',
      saldoFisico: '6012.469567',
      valorPeriodo: '73430.04',
      percentualExecutado: 36.67,
    })
  })

  it('recalcula o item que a planilha deixou sem fórmulas (linha 44)', () => {
    const i = r.validacao?.itens.find((x) => x.linha === 44)
    expect(i?.calculado).toMatchObject({ valorContratado: '15035.84', valorPeriodo: '0.00', saldoFinanceiro: '15035.84', qtdAcumuladaAtual: '0.000000' })
  })

  it('totais do sistema × totais da planilha', () => {
    expect(r.validacao?.totais).toEqual({
      valorContratado: '1346765.07',
      valorAcumuladoAnterior: '0.00',
      valorPeriodo: '92167.50',
      valorAcumuladoAtual: '92167.50',
      saldoFinanceiro: '1254597.57',
      percentualExecutadoFinanceiro: 6.84,
    })
    expect(r.validacao?.totaisOrigem).toMatchObject({ valorPeriodo: '92167.50', saldoFinanceiro: '1239561.76' })
  })

  it('diferença de R$ 0,01 no total contratado é explicada, não escondida', () => {
    const a = alertas('DIFERENCA_DE_ARREDONDAMENTO')
    expect(a).toHaveLength(1)
    expect(a[0]).toMatchObject({
      severidade: 'aviso',
      origem: [{ celula: 'F48', formula: 'SUM(F9:F44)' }],
      // a planilha soma valores sem arredondar (…,10); as linhas que ela mesma mostra somam …,07
      detalhes: { campo: 'valor_contratado', origem: '1346765.10', sistema: '1346765.07', linhasSomadas: '1346765.07' },
    })
    expect(a[0]?.mensagem).toContain('Vale o valor do sistema')
  })

  it('cada linha calculada bate com a planilha ao centavo (tolerância zero)', () => {
    expect(alertas('DIVERGENCIA_DE_CALCULO')).toHaveLength(0)
  })

  it('nenhum valor financeiro trafega como número de ponto flutuante', () => {
    for (const reg of r.registros) {
      for (const campo of ['preco_unitario', 'quantidade_contratada', 'valor_contratado', 'valor_periodo', 'qtd_periodo']) {
        if (campo in reg.dados && reg.dados[campo] !== null) expect(typeof reg.dados[campo], `${reg.chave}.${campo}`).toBe('string')
      }
    }
  })
})

describe('inconsistências da planilha (detectadas, nunca corrigidas em silêncio)', () => {
  it('I1: saldo financeiro total não soma o item 17 do bloco B', () => {
    const n48 = alertas('TOTAL_NAO_INCLUI_ITENS').find((a) => a.origem?.[0]?.celula === 'N48')
    expect(n48).toMatchObject({ severidade: 'erro', detalhes: { campo: 'saldo_financeiro', impacto: '15035.84' } })
    expect(n48?.mensagem).toContain('R$ 15.035,84 menor')
    const semEfeitoHoje = alertas('TOTAL_NAO_INCLUI_ITENS').filter((a) => a.severidade === 'aviso')
    expect(semEfeitoHoje.map((a) => a.origem?.[0]?.celula)).toEqual(['K48', 'L48', 'M48'])
    expect(alertas('TOTAL_DIVERGENTE').map((a) => a.detalhes?.campo)).toEqual(['saldo_financeiro'])
  })

  it('I2: acumulado atual sem fórmula nas linhas 38–44 e valores ausentes na linha 44', () => {
    const porColuna = Object.fromEntries(alertas('CALCULO_AUSENTE').map((a) => [a.detalhes?.campo, a.detalhes?.linhas]))
    expect(porColuna).toEqual({
      qtd_acumulada_atual: '38,39,40,41,42,43,44',
      valor_acumulado_anterior: '44',
      valor_periodo: '44',
      valor_acumulado_atual: '44',
      saldo_financeiro: '44',
    })
  })

  it('I3: acumulado anterior da cantoneira copiado de outro item (=G41/5)', () => {
    expect(alertas('FORMULA_SUSPEITA')).toHaveLength(1)
    expect(alertas('FORMULA_SUSPEITA')[0]?.origem?.[0]).toMatchObject({ celula: 'G42', formula: 'G41/5' })
  })

  it('I4: valor do contrato no cabeçalho difere da soma dos itens', () => {
    expect(alertas('VALOR_CONTRATO_DIVERGENTE')[0]?.origem?.[0]).toMatchObject({ celula: 'I2', formula: 'D81' })
  })

  it('I5: 10 itens em "un" com quantidade fracionada (um alerta só; 1820 × 0,55 = 1001 não conta)', () => {
    const a = alertas('QUANTIDADE_FRACIONADA')
    expect(a).toHaveLength(1)
    expect(a[0]?.detalhes?.linhas).toBe('21,22,23,25,26,39,40,41,43,44')
  })

  it('I6: quantidade do período estimada por pesos de setor + comentário com outra regra', () => {
    expect(alertas('QUANTIDADE_ESTIMADA_POR_FORMULA').map((a) => a.origem?.[0]?.celula)).toEqual(['H10', 'H13', 'H19'])
    const comentario = alertas('COMENTARIO_NA_ORIGEM')
    expect(comentario).toHaveLength(1)
    expect(comentario[0]?.origem?.map((o) => o.celula)).toEqual(['H10', 'H13', 'H19'])
    expect(alertas('REGRA_EM_TEXTO_LIVRE')).toHaveLength(2)
  })

  it('I7: período sem ano e data da medição antes do fim do período', () => {
    expect(alertas('PERIODO_SEM_ANO')[0]?.severidade).toBe('aviso')
    expect(alertas('DATA_MEDICAO_INCOERENTE')[0]?.mensagem).toContain('anterior ao fim do período')
  })

  it('I8: obra e contratante ausentes bloqueiam a aprovação', () => {
    const campos = alertas('CAMPO_OBRIGATORIO_AUSENTE').map((a) => a.detalhes?.campo)
    expect(campos).toEqual(['obra', 'contratante'])
    expect(r.resumo.prontoParaAprovar).toBe(false)
  })

  it('I9: unidades da lista da planilha que o sistema não tem', () => {
    expect(alertas('UNIDADE_NAO_CADASTRADA').find((a) => a.severidade === 'info')?.mensagem).toContain('t, vb, cj, mês, l, pt')
  })

  it('composição: percentual rotulado "aço" é aço + placa', () => {
    expect(alertas('PERCENTUAL_NAO_CONFERE')).toHaveLength(1)
    expect(alertas('PERCENTUAL_NAO_CONFERE')[0]?.mensagem).toContain('soma de "MATRIAL DO AÇO" + "MATERIAL PLACA"')
  })

  it('sem falso positivo: nenhuma divergência de cálculo linha a linha nem fórmula fora do padrão', () => {
    expect(alertas('DIVERGENCIA_DE_CALCULO')).toHaveLength(0)
    expect(alertas('FORMULA_FORA_DO_PADRAO')).toHaveLength(0)
    expect(alertas('ITEM_DUPLICADO')).toHaveLength(0)
  })
})

describe('composição do contrato e rodapé', () => {
  it('resumo material × mão de obra e tabela de preços cheios', () => {
    const comp = r.boletim?.composicao
    expect(comp?.resumo.map((x) => x.rotulo)).toEqual(['MATRIAL DO AÇO', 'MATERIAL PLACA', 'MÃO DE OBRA', 'TOTAL CONTRATO'])
    expect(comp?.resumo[2]?.valor).toMatchObject({ ref: 'D81', formula: '3612500-(D80+D79)' })
    expect(comp?.precos).toHaveLength(10)
    expect(comp?.precos[0]).toMatchObject({ descricao: 'FORN. E INST. DE PAREDE DE DRYWALL ST/M70/ST', precoMaoObra: { ref: 'E86', formula: 'D86*$E$81' } })
  })

  it('observações e dados para NF ficam como referência (não viram documento fiscal)', () => {
    expect(r.boletim?.observacoes.map((o) => o.texto)).toEqual([
      'DIVISÃO DE PESO DE MATERIAL E SERVIÇO ENTRE BLOCO A E B = 45% A E 55% B',
      'DIVISÃO DE PESO ENTRE SETORES 1, 2 E 3 = 40% 1, 20% 2 E 40% 3',
    ])
    expect(r.boletim?.dadosNotaFiscal.map((d) => d.rotulo)).toEqual(['RAZÃO SOCIAL', 'ENDEREÇO', 'VALOR DA MED.', 'VALOR DA NF'])
    expect(r.registros.some((x) => (x.destino as string) === 'documento_fiscal')).toBe(false)
  })
})

describe('registros sugeridos para revisão (nada é gravado)', () => {
  it('um registro por destino, com pendências e marcação financeira', () => {
    const porDestino = r.registros.reduce<Record<string, number>>((acc, x) => ({ ...acc, [x.destino]: (acc[x.destino] ?? 0) + 1 }), {})
    expect(porDestino).toEqual({
      obra: 1,
      cliente: 1,
      contrato: 1,
      contrato_composicao: 4,
      local: 2,
      contrato_item: 34,
      boletim_medicao: 1,
      boletim_item: 3,
    })
    const obra = r.registros.find((x) => x.destino === 'obra')
    expect(obra).toMatchObject({ confianca: 'baixa', dados: { nome: null, sugestao_nome: 'boletim-exemplo-anonimo' } })
    expect(obra?.pendencias.length).toBeGreaterThan(0)
    expect(r.registros.filter((x) => x.destino === 'contrato_item').every((x) => x.financeiro)).toBe(true)
  })

  it('chaves naturais únicas por bloco + item (base da prevenção de duplicidade)', () => {
    const chaves = r.registros.filter((x) => x.destino === 'contrato_item').map((x) => x.chave)
    expect(new Set(chaves).size).toBe(34)
    expect(chaves[0]).toBe('item|BLOCO A|1')
  })

  it('todo item aponta para a aba e a linha de origem', () => {
    for (const x of r.registros.filter((y) => y.destino === 'contrato_item')) {
      expect(x.origem[0]).toMatchObject({ aba: '1ª MED ' })
      expect(x.origem[0]?.linha).toBeGreaterThan(8)
    }
  })

  it('a mesma entrada produz sempre o mesmo resultado (hash e registros)', () => {
    const de_novo = analisarArquivo({ bytes, nome: NOME })
    expect(de_novo.arquivo.sha256).toBe(r.arquivo.sha256)
    expect(de_novo.registros).toEqual(r.registros)
  })
})

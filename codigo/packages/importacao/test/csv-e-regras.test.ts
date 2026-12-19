// CSV + regras de cálculo das Diretrizes (item 4: pintura, m², R$ 30,00, 1.000 m²).
import { describe, expect, it } from 'vitest'
import { analisarArquivo, lerCsv, normalizarUnidade } from '../src'
import { interpretarNumero } from '../src/parsers/csv'
import { centavos, dec6, formatarQuantidade, formatarReais, preco10, textoCentavos, textoDec6, textoPreco10, valorLinha } from '../src/decimal'

const BOLETIM_CSV = [
  'BOLETIM DE MEDIÇÃO;;;;;;',
  'MEDIÇÃO:;2;;PERÍODO:;01/12/2026 - 15/12/2026;;',
  'OBRA:;Residencial Exemplo;;CONTRATANTE:;Construtora Exemplo;;',
  ';;;;;;',
  'ITEM;DISCRIMINAÇÃO;UNID.;PREÇO UNIT.;QTDE. CONTRATADA;QUANTID. ACUMUL. ANTERIOR;QUANTIDADES MEDIDAS NO PERÍODO',
  ';TORRE 1;;;;;',
  '1;Pintura;m²;30,00;1.000,00;150,00;100,00',
  '2;Reboco;m²;25,50;400;0;40',
  '3;"Alvenaria; vedação";m2;"R$ 48,90";120;0;0',
  ';TOTAIS;;;;;',
].join('\r\n')

describe('regras de cálculo das Diretrizes (exemplo da pintura)', () => {
  const r = analisarArquivo({ bytes: new TextEncoder().encode(BOLETIM_CSV), nome: 'medicao-2.csv', mime: 'text/csv' })
  const pintura = r.validacao?.itens.find((i) => i.descricao === 'Pintura')

  it('reproduz a tabela do item 4 das Diretrizes', () => {
    expect(r.classificacao).toMatchObject({ tipo: 'boletim_medicao', confianca: 'alta' })
    expect(pintura?.local).toBe('TORRE 1')
    expect(pintura?.calculado).toEqual({
      valorContratado: '30000.00',
      qtdAcumuladaAtual: '250.000000',
      saldoFisico: '750.000000',
      valorAcumuladoAnterior: '4500.00',
      valorPeriodo: '3000.00',
      valorAcumuladoAtual: '7500.00',
      saldoFinanceiro: '22500.00',
      percentualExecutado: 25,
    })
  })

  it('cabeçalho com obra e contratante: sem pendência de identificação; período com ano', () => {
    expect(r.boletim?.cabecalho.obra?.valor).toBe('Residencial Exemplo')
    expect(r.boletim?.cabecalho.contratante?.valor).toBe('Construtora Exemplo')
    expect(r.validacao?.periodo).toEqual({ inicio: '2026-12-01', fim: '2026-12-15', anoInferido: false })
    expect(r.alertas.filter((a) => a.codigo === 'CAMPO_OBRIGATORIO_AUSENTE')).toHaveLength(0)
    expect(r.registros.find((x) => x.destino === 'obra')).toMatchObject({ confianca: 'alta', dados: { nome: 'Residencial Exemplo' } })
  })

  it('campos entre aspas com ";" e valores com R$ são lidos corretamente', () => {
    const alvenaria = r.validacao?.itens.find((i) => i.codigo === '3')
    expect(alvenaria).toMatchObject({ descricao: 'Alvenaria; vedação', precoUnitario: '48.9000000000' })
    expect(alvenaria?.calculado.valorContratado).toBe('5868.00')
  })

  it('totais somam as linhas já arredondadas', () => {
    expect(r.validacao?.totais).toMatchObject({ valorContratado: '46068.00', valorPeriodo: '4020.00', valorAcumuladoAtual: '8520.00' })
  })
})

describe('leitura de CSV', () => {
  it('Windows-1252 (Excel brasileiro) é decodificado', () => {
    const latin1 = Uint8Array.from([...'DISCRIMINAÇÃO;UNID.\r\nPintura;m²'].map((c) => c.charCodeAt(0)))
    const doc = lerCsv(latin1)
    expect(doc.abas[0]?.celulas.get('A1')?.valor).toBe('DISCRIMINAÇÃO')
    expect(doc.abas[0]?.celulas.get('B2')?.valor).toBe('m²')
  })

  it('"=..." continua texto (sem avaliação, sem injeção)', () => {
    const doc = lerCsv(new TextEncoder().encode('a;b\n=HYPERLINK("http://x.invalid");2'))
    expect(doc.abas[0]?.celulas.get('A2')?.valor).toBe('=HYPERLINK("http://x.invalid")')
    expect(doc.abas[0]?.celulas.get('A2')?.formula).toBeUndefined()
  })

  it('números no padrão brasileiro e no padrão internacional', () => {
    expect(interpretarNumero('1.234,56', true)).toBe(1234.56)
    expect(interpretarNumero('R$ 1.234,56', true)).toBe(1234.56)
    expect(interpretarNumero('(10,5)', true)).toBe(-10.5)
    expect(interpretarNumero('45%', true)).toBe(0.45)
    expect(interpretarNumero('1.234', true)).toBe(1234)
    expect(interpretarNumero('1,234.56', false)).toBe(1234.56)
    expect(interpretarNumero('12/11', true)).toBeNull()
    expect(interpretarNumero('1.2.3,4,5', true)).toBeNull()
  })
})

describe('comportamento financeiro (preço 10 casas · quantidade 6 · centavo por linha)', () => {
  it('quantidade com 6 casas e preço com 10, lidos do valor em cache do Excel sem erro de ponto flutuante', () => {
    expect(textoDec6(dec6(16.876088598400003))).toBe('16.876089')
    expect(textoDec6(dec6(0.1 + 0.2))).toBe('0.300000')
    expect(textoDec6(dec6(1820 * 0.55))).toBe('1001.000000')
    expect(textoPreco10(preco10(16.876088598400003))).toBe('16.8760885984')
    expect(textoPreco10(preco10('0.12345678905'))).toBe('0.1234567891')
    expect(textoPreco10(preco10(-2.00000000005))).toBe('-2.0000000001')
  })

  it('o produto é exato: só o valor da linha é arredondado, uma vez, meio para longe do zero', () => {
    // 3 × 0,3333333333 = 0,9999999999 → R$ 1,00 (com 6 casas o preço já viraria 0,333333)
    expect(textoCentavos(valorLinha(dec6(3), preco10('0.3333333333')))).toBe('1.00')
    expect(textoCentavos(valorLinha(dec6(1), preco10('0.005')))).toBe('0.01')
    expect(textoCentavos(valorLinha(dec6(1), preco10('0.0049999999')))).toBe('0.00')
    expect(textoCentavos(valorLinha(dec6(-1), preco10('0.005')))).toBe('-0.01')
    // sem estouro nem perda em valores grandes: 1.000.000 × 9.999,9999999999 = 9.999.999.999,9999
    expect(textoCentavos(valorLinha(dec6('1000000'), preco10('9999.9999999999')))).toBe('10000000000.00')
  })

  it('as 4 casas a mais do preço mudam o centavo: por isso 10 casas', () => {
    // 1.000 × 2,0000049999 = 2.000,0049999 → R$ 2.000,00
    expect(textoCentavos(valorLinha(dec6(1000), preco10('2.0000049999')))).toBe('2000.00')
    // o mesmo preço cortado em 6 casas vira 2,000005 → 2.000,005 → R$ 2.000,01 (1 centavo a mais)
    expect(textoCentavos(valorLinha(dec6(1000), preco10('2.000005')))).toBe('2000.01')
  })

  it('total = soma das linhas arredondadas (nunca arredonda a soma de valores brutos)', () => {
    const linhas = [valorLinha(dec6(1), preco10('0.005')), valorLinha(dec6(1), preco10('0.005')), valorLinha(dec6(1), preco10('0.005'))]
    expect(textoCentavos(linhas.reduce((a, b) => a + b, 0n))).toBe('0.03') // brutos somariam 0,015 → 0,02
  })

  it('formatos para o usuário (exibição com 2 casas)', () => {
    expect(formatarReais(centavos(1346765.04))).toBe('R$ 1.346.765,04')
    expect(formatarReais(-3n)).toBe('-R$ 0,03')
    expect(formatarQuantidade(dec6(1180.35))).toBe('1.180,35')
    expect(formatarQuantidade(dec6(360))).toBe('360')
  })
})

describe('unidades', () => {
  it('normaliza e separa o que o banco ainda não aceita', () => {
    expect(normalizarUnidade('m²')).toMatchObject({ codigo: 'M2', cadastradaNoSistema: true })
    expect(normalizarUnidade(' UN. ')).toMatchObject({ codigo: 'UN', cadastradaNoSistema: true })
    expect(normalizarUnidade('vb')).toMatchObject({ codigo: 'VB', cadastradaNoSistema: false })
    expect(normalizarUnidade('xyz')).toMatchObject({ codigo: null, cadastradaNoSistema: false })
  })
})

// Leitor .xlsx próprio: estrutura física da planilha de boletim (cópia anônima da BM Tech Norte).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { lerXlsx, PacoteZip, type Aba } from '../src'
import { traduzirFormula, referenciasDa } from '../src/referencias'
import { xlsxMinimo } from './apoio/zip'

let aba: Aba

beforeAll(() => {
  const doc = lerXlsx(new PacoteZip(readFileSync(join(__dirname, 'fixtures', 'boletim-exemplo-anonimo.xlsx'))))
  expect(doc.abas).toHaveLength(1)
  aba = doc.abas[0] as Aba
})

const cel = (r: string) => aba.celulas.get(r)

describe('estrutura da aba', () => {
  it('nome exato (com o espaço final), mesclas, comentários, validação e desenhos', () => {
    expect(aba.nome).toBe('1ª MED ')
    expect(aba.mesclas).toHaveLength(52)
    expect(aba.mesclas.map((m) => m.ref)).toEqual(expect.arrayContaining(['A48:E48', 'G5:J5', 'K5:N5', 'A56:G69']))
    expect(aba.temComentarios).toBe(true)
    expect(aba.temDesenhos).toBe(true)
    expect(aba.validacoes[0]?.opcoes).toEqual(['m', 'm²', 'm³', 'kg', 't', 'un', 'vb', 'cj', 'h', 'mês', 'l', 'pt'])
  })

  it('comentários ficam presos às células de origem', () => {
    for (const r of ['H10', 'H13', 'H19']) expect(cel(r)?.comentario).toMatch(/20% A1 - 20% A3 - 10% A2/)
  })
})

describe('valores, fórmulas e cache', () => {
  it('texto compartilhado, número, data e percentual', () => {
    expect(cel('B10')?.valor).toBe('FORN. E INST. DE PAREDE DE DRYWALL ST/M70/ST ESTRUTURA')
    expect(cel('N1')?.valor).toBe(1)
    expect(cel('N3')?.valor).toEqual(new Date(Date.UTC(2026, 10, 27)))
    expect(cel('E79')?.ehPercentual).toBe(true)
    expect(cel('D79')?.ehPercentual).toBeUndefined()
  })

  it('fórmula simples guarda a expressão e o valor em cache', () => {
    expect(cel('D10')?.formula).toBe('$E$86*0.5')
    expect(cel('H10')?.formula).toBe('E10*(40%*4/6+20%*1/6+40%*1/6)')
    expect(cel('N48')).toMatchObject({ formula: 'SUM(N9:N43)' })
    expect(typeof cel('N48')?.valor).toBe('number')
  })

  it('fórmulas compartilhadas são traduzidas para cada célula', () => {
    expect(cel('I10')?.formula).toBe('H10+G10')
    expect(cel('I37')?.formula).toBe('H37+G37')
    expect(cel('J47')?.formula).toBe('E47-I47')
    expect(cel('K43')?.formula).toBe('G43*D43')
    expect(cel('G42')?.formula).toBe('G41/5')
  })

  it('o que falta na planilha continua faltando (não inventa)', () => {
    for (const r of ['I38', 'I44', 'K44', 'L44', 'M44', 'N44', 'L2', 'I3']) {
      expect(cel(r)?.formula, r).toBeUndefined()
    }
    expect(cel('L2')?.valor).toBe('-')
  })
})

describe('tradução de referências', () => {
  it('respeita $, não confunde funções nem literais de texto', () => {
    expect(traduzirFormula('H9+G9', 1, 0)).toBe('H10+G10')
    expect(traduzirFormula('$E$86*0.5+E86', 2, 1)).toBe('$E$86*0.5+F88')
    expect(traduzirFormula('A$1*$B2', 3, 3)).toBe('D$1*$B5')
    expect(traduzirFormula('LOG10(A1)+ATAN2(B1,C1)', 1, 0)).toBe('LOG10(A2)+ATAN2(B2,C2)')
    expect(traduzirFormula('IF(A1="B2",SUM(C1:C9),0)', 1, 0)).toBe('IF(A2="B2",SUM(C2:C10),0)')
    expect(traduzirFormula('A1', -1, 0)).toBe('#REF!')
  })

  it('lista as referências citadas', () => {
    expect(referenciasDa('G41/5')).toEqual([{ linha: 41, coluna: 7 }])
  })
})

describe('outros tipos de célula', () => {
  it('string inline, booleano, erro e sistema de datas 1904', () => {
    const doc = lerXlsx(
      new PacoteZip(
        xlsxMinimo(
          '<row r="1"><c r="A1" t="inlineStr"><is><t>olá</t></is></c><c r="B1" t="b"><v>1</v></c><c r="C1" t="e"><v>#REF!</v></c></row>',
        ),
      ),
    )
    const a = doc.abas[0] as Aba
    expect(a.celulas.get('A1')?.valor).toBe('olá')
    expect(a.celulas.get('B1')?.valor).toBe(true)
    expect(a.celulas.get('C1')?.erro).toBe('#REF!')
  })
})

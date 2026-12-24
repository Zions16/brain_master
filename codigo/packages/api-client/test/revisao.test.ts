import { it, expect } from 'vitest'
import { prepararRevisao, documentoFolha, type DetalheFolha } from '../src'
it('soma adiantamento e desconto em centavos e impede líquido zero', () => {
  const previa = {
    funcionarios: [{ funcionario_id: 'a', nome: 'Ana', bruto: '1.00', obras: [] }],
    total_bruto: '1.00',
  }
  const fazer = (desconto: string, motivo = 'Vale') =>
    prepararRevisao(previa, 'empresa', {
      a: { conta_id: 'x', desconto, adiantamento: '0,20', motivo },
    })
  expect(fazer('0,10').itens[0]).toMatchObject({ desconto: '0.30', adiantamento: '0.20' })
  for (const n of ['-1', '0.801', '0.80', '1e3']) expect(() => fazer(n)).toThrow()
  expect(() => fazer('', ' ')).toThrow()
})
it('separa demonstrativos e recusa emissão de lote sem aprovação vigente', () => {
  const nomes = ['Ana', 'Bia']
  const lote: DetalheFolha = {
    inicio: '2026-11-01',
    banco_ispb: null,
    reversoes: [],
    previa: {
      total_bruto: '2.00',
      funcionarios: nomes.map((nome) => ({ nome, funcionario_id: nome, obras: [], bruto: '1.00' })),
    },
    aprovacao: {
      criado_em: '2026-12-01T12:00:00Z',
      resumo: {
        origem: 'origem-secreta',
        lote_id: 'lote',
        bruto: '2.00',
        liquido: '1.80',
        descontos: '0.20',
        itens: nomes.map((nome) => ({
          funcionario_id: nome,
          conta_id: 'conta-secreta',
          bruto: '1.00',
          liquido: '0.90',
          desconto: '0.10',
        })),
      },
    },
  }
  const pessoal = documentoFolha(lote, 'Ana')
  expect(pessoal).toContain('Ana')
  expect(pessoal).not.toMatch(/Bia|secreta|Totais do lote/)
  expect(documentoFolha(lote)).toContain('Líquido R$ 1,80')
  expect(() => documentoFolha({ ...lote, aprovacao: null })).toThrow()
})

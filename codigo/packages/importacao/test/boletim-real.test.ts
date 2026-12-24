// Caso A com o ARQUIVO REAL do cliente (decisão D8): o original fica fora do Git, em
// ~/Brain Master/fixtures-reais/. O teste só roda se BM_FIXTURES_REAIS apontar para essa pasta;
// no CI e em outras máquinas ele é pulado.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { analisarArquivo } from '../src'

const pasta = process.env.BM_FIXTURES_REAIS
const arquivo = pasta ? join(pasta, 'boletim-bm-tech-norte.xlsx') : ''

describe.skipIf(!pasta || !existsSync(arquivo))('planilha real BM Tech Norte (fora do Git)', () => {
  it('estrutura, totais e o saldo subestimado em R$ 12.028,67', () => {
    const r = analisarArquivo({ bytes: readFileSync(arquivo), nome: 'boletim-real.xlsx' })
    expect(r.classificacao).toMatchObject({ tipo: 'boletim_medicao', confianca: 'alta' })
    expect(r.resumo).toMatchObject({ locais: 2, itens: 34 })
    // Preço com 10 casas: o período bate com a planilha (com 6 casas dava R$ 73.734,01).
    expect(r.validacao?.totais).toMatchObject({ valorContratado: '1077412.07', valorPeriodo: '73734.00', valorAcumuladoAnterior: '0.00' })
    expect(r.alertas.filter((a) => a.codigo === 'DIVERGENCIA_DE_CALCULO')).toHaveLength(0)
    // F48 mostra R$ …,08 porque soma valores sem arredondar; as linhas que a planilha mostra somam R$ …,07.
    const arred = r.alertas.find((a) => a.codigo === 'DIFERENCA_DE_ARREDONDAMENTO')
    expect(arred?.detalhes).toEqual({ campo: 'valor_contratado', origem: '1077412.08', sistema: '1077412.07', linhasSomadas: '1077412.07' })
    expect(r.validacao?.totaisOrigem).toMatchObject({ valorPeriodo: '73734.00', saldoFinanceiro: '991649.41' })
    const n48 = r.alertas.find((a) => a.codigo === 'TOTAL_NAO_INCLUI_ITENS' && a.origem?.[0]?.celula === 'N48')
    expect(n48?.detalhes?.impacto).toBe('12028.67')
    expect(r.boletim?.cabecalho.valor_contrato?.valor).toBeCloseTo(1077412.03, 2)
    expect(r.registros.find((x) => x.destino === 'obra')?.dados.sugestao_nome).toBe('boletim-real')
  })
})

import { describe, expect, it } from 'vitest'
import type { ProducaoFuncionario } from '@brain-master/contracts'
import { calcularRentabilidadeProducao } from '../src/rentabilidade-producao'
import { gerarBaseDemo } from '../src/seed'
import {
  amostrasDaSerie,
  custoPorUnidade,
  difMargemFuncao,
  empilhadoPorCategoria,
  fatiasParticipacao,
  linhasVisao,
  matrizCalor,
  ordenarRanking,
  pontosProdutividade,
  producaoPorDia,
  resumoCaixa,
  servicosComparaveis,
  totaisVisao,
} from '../src/visao-producao'

const HOJE = '2026-12-12'
const base = gerarBaseDemo(HOJE)
const r = calcularRentabilidadeProducao(
  { origem: 'demonstracao', empresa: { id: base.empresa.id, nome: base.empresa.nome }, obras: base.obras, funcionarios: base.funcionarios, servicos: base.servicos, medicoes: base.medicoes, pagamentos: base.pagamentos, usuarios: base.usuarios, hoje: HOJE },
  { inicio: '2026-07-01', fim: HOJE },
)
const cent = (v: number) => Math.round(v * 100)

function pessoa(id: string, extra: Partial<ProducaoFuncionario>): ProducaoFuncionario {
  return { ...r.funcionarios[0]!, funcionario_id: id, nome: id, ...extra }
}

describe('mesma base em todas as visualizações (RN-071)', () => {
  it('barras, dispersão, rosca e tabela somam o mesmo que o resumo', () => {
    const linhas = linhasVisao(r.funcionarios)
    const t = totaisVisao(linhas)
    expect(t.producao).toBe(r.resumo.producao)
    expect(t.custo_incorrido).toBe(r.resumo.custo_incorrido)
    expect(t.contribuicao).toBe(r.resumo.contribuicao)
    const { fatias, fora } = fatiasParticipacao(linhas)
    expect(fora).toHaveLength(0)
    expect(fatias.length).toBeLessThanOrEqual(6)
    expect(fatias.reduce((s, f) => s + cent(f.valor), 0) / 100).toBe(r.resumo.producao)
    expect(fatias.reduce((s, f) => s + f.pessoas, 0)).toBe(linhas.filter((l) => l.producao > 0).length)
  })

  it('a rosca deixa de fora produção negativa (estorno) e avisa', () => {
    const linhas = linhasVisao([pessoa('a', { producao: 100 }), pessoa('b', { producao: -20 })])
    const { fatias, fora } = fatiasParticipacao(linhas)
    expect(fatias.map((f) => f.valor)).toEqual([100])
    expect(fora.map((l) => l.funcionario_id)).toEqual(['b'])
  })

  it('barras empilhadas por categoria fecham com a produção de cada pessoa', () => {
    const { categorias, linhas } = empilhadoPorCategoria(r.funcionarios)
    expect(categorias.length).toBeLessThanOrEqual(5)
    for (const l of linhas) expect(Object.values(l.valores).reduce((s, v) => s + cent(v), 0)).toBe(cent(l.total))
  })
})

describe('ranking', () => {
  it('ordena por margem, contribuição e produção; quem não tem o indicador vai para o fim', () => {
    const a = pessoa('a', { margem: 40, contribuicao: 500, producao: 1000, dias_com_producao: 10 })
    const b = pessoa('b', { margem: 50, contribuicao: 300, producao: 600, dias_com_producao: 2 })
    const sem = pessoa('c', { margem: null, contribuicao: 0, producao: 0, dias_com_producao: 0 })
    expect(ordenarRanking([sem, a, b], 'margem').map((f) => f.funcionario_id)).toEqual(['b', 'a', 'c'])
    expect(ordenarRanking([sem, b, a], 'contribuicao').map((f) => f.funcionario_id)).toEqual(['a', 'b', 'c'])
    expect(ordenarRanking([a, sem, b], 'produtividade').map((f) => f.funcionario_id)).toEqual(['b', 'a', 'c'])
    expect(producaoPorDia(b)).toBe(300)
    expect(producaoPorDia(sem)).toBeNull()
  })

  it('custo por unidade só com uma única unidade; menor custo primeiro', () => {
    const m2 = pessoa('a', { custo_incorrido: 500, quantidades: [{ unidade: 'm²', quantidade: 100 }] })
    const barato = pessoa('b', { custo_incorrido: 300, quantidades: [{ unidade: 'm²', quantidade: 100 }] })
    const misto = pessoa('c', { custo_incorrido: 300, quantidades: [{ unidade: 'm', quantidade: 10 }, { unidade: 'm²', quantidade: 10 }] })
    expect(custoPorUnidade(m2)).toEqual({ valor: 5, unidade: 'm²' })
    expect(custoPorUnidade(misto)).toBeNull()
    expect(ordenarRanking([misto, m2, barato], 'custo_unidade').map((f) => f.funcionario_id)).toEqual(['b', 'a', 'c'])
  })

  it('compara com a margem da própria função, só quando há colegas na função', () => {
    const pedreiros = r.por_funcao.find((g) => g.funcao === 'Pedreiro')!
    const um = r.funcionarios.find((f) => f.funcao === 'Pedreiro' && f.margem !== null)!
    expect(difMargemFuncao(um, r.por_funcao)).toBe(Math.round((um.margem! - pedreiros.margem!) * 10) / 10)
    const sozinho = r.funcionarios.find((f) => r.por_funcao.find((g) => g.funcao === f.funcao)!.funcionarios === 1)!
    expect(difMargemFuncao(sozinho, r.por_funcao)).toBeNull()
  })
})

describe('mapa de calor, box plot e produtividade física', () => {
  it('mapa de calor: semanas de segunda a domingo, dias fora do período vazios, total preservado', () => {
    const { semanas, max } = matrizCalor(r.diario)
    expect(semanas[0]!.inicio).toBe('2026-06-29') // segunda antes de 01/07
    expect(semanas[0]!.dias.slice(0, 2)).toEqual([null, null])
    const soma = semanas.flatMap((s) => s.dias).reduce((t, d) => t + (d ? cent(d.producao) : 0), 0)
    expect(soma / 100).toBe(r.resumo.producao)
    expect(max).toBe(Math.max(...r.diario.map((d) => d.producao)))
  })

  it('box plot: quartis corretos e nada com menos de 5 amostras', () => {
    expect(resumoCaixa([1, 2, 3, 4])).toBeNull()
    expect(resumoCaixa([5, 1, 4, 2, 3])).toEqual({ min: 1, q1: 2, mediana: 3, q3: 4, max: 5, n: 5 })
    const f = r.funcionarios[0]!
    const amostras = amostrasDaSerie(f.serie, f.inicio_participacao)
    expect(amostras.length).toBe(f.serie.filter((p) => !p.parcial && p.fim >= f.inicio_participacao!).length)
    expect(amostrasDaSerie(f.serie, null)).toEqual([])
  })

  it('produtividade física compara só quem executou o mesmo serviço (mesma unidade)', () => {
    const comparaveis = servicosComparaveis(r.funcionarios)
    expect(comparaveis.length).toBeGreaterThan(0)
    const s = comparaveis[0]!
    const pontos = pontosProdutividade(r.funcionarios, s.servico_id)
    expect(pontos).toHaveLength(s.pessoas)
    expect(new Set(pontos.map((p) => p.unidade)).size).toBe(1)
    for (const p of pontos) expect(p.custo_por_unidade).toBeGreaterThan(0)
  })
})

describe('opções dos filtros', () => {
  it('traz obras, funcionários com medição e funções da empresa', () => {
    expect(r.opcoes.obras.length).toBe(base.obras.filter((o) => o.empresa_id === base.empresa.id).length)
    expect(r.opcoes.funcoes).toContain('Pedreiro')
    expect(r.opcoes.funcionarios.every((f) => f.funcao)).toBe(true)
  })
})

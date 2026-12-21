import { reaisPessoais as reais } from './medicoes'
import type { ClienteApi } from './cliente'

export type PreviaFolha = {
  total_bruto: string
  funcionarios: {
    funcionario_id: string
    nome: string
    bruto: string
    obras: { obra_id: string; nome: string; medicoes: number; bruto: string; versao: string }[]
  }[]
}
export type TipoFolha = 'mensal' | 'quinzenal' | 'semanal'
type Periodo = { mes: string; tipo: TipoFolha; inicio: string }
export const frequencias = (['quinzenal', 'semanal', 'mensal'] as const).map((valor) => ({
  valor,
  rotulo: valor[0]!.toUpperCase() + valor.slice(1),
}))
const br = (iso: string) => iso.split('-').reverse().join('/')
export function periodoLote(l: { inicio: string; fim?: string; periodicidade?: TipoFolha }) {
  return l.fim && l.periodicidade && l.periodicidade !== 'mensal'
    ? br(l.inicio) + ' a ' + br(l.fim)
    : l.inicio.slice(0, 7).split('-').reverse().join('/')
}
export function periodosFolha(mes: string, tipo: TipoFolha) {
  const d = new Date(mes + '-01T00:00:00Z')
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  const dias =
    tipo === 'mensal'
      ? [1]
      : tipo === 'quinzenal'
        ? [1, 16]
        : Array.from({ length: 5 }, (_, i) => 1 + ((8 - d.getUTCDay()) % 7) + i * 7).filter(
            (v) => v <= ultimo
          )
  return dias.map((dia) => {
    const data = (n: number) =>
      new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), n)).toISOString().split('T')[0]!
    const valor = data(dia)
    const fim = data(tipo === 'semanal' ? dia + 6 : tipo === 'quinzenal' && dia === 1 ? 15 : ultimo)
    return { valor, fim, rotulo: br(valor) + ' a ' + br(fim) }
  })
}
export type FechamentoPeriodo = Periodo & { chave: string; previa: PreviaFolha }
export type AjusteFolha = {
  desconto: string
  adiantamento: string
  motivo: string
  conta_id: string
}
export type LinhaRevisao = {
  funcionario_id: string
  conta_id: string
  desconto: string
  adiantamento?: string
  motivo?: string
}
export type RevisaoFolha = { origem: string; itens: LinhaRevisao[] }
export type ResumoFolha = {
  lote_id: string
  origem: string
  itens: (LinhaRevisao & { bruto: string; liquido: string })[]
  bruto: string
  descontos: string
  liquido: string
}
export type RetornoSimulado = {
  referencia: string
  funcionario_id: string
  liquido: string
  estado: 'aceito' | 'rejeitado'
}
export type ItemSimulado = Omit<RetornoSimulado, 'estado'> & {
  estado: RetornoSimulado['estado'] | 'pendente'
}
export type DetalheFolha = {
  simulacao?: ItemSimulado[] | null
  previa: PreviaFolha
  banco_ispb: string | null
  inicio: string
  fim?: string
  periodicidade?: TipoFolha
  reversoes: {
    id: string
    criado_em: string
    motivo: string
    aprovado_em: string
    autor: string
    aprovado_por: string
  }[]
  aprovacao: { criado_em: string; resumo: ResumoFolha } | null
}
function centavos(v: string) {
  const texto = v.trim().replace(',', '.') || '0'
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(texto))
    throw new Error('Use valores positivos com até duas casas e sem separador de milhar.')
  const [i, d = ''] = texto.split('.')
  return BigInt(i! + d.padEnd(2, '0'))
}
function decimal(n: bigint) {
  const s = n.toString().padStart(3, '0')
  return s.slice(0, -2) + '.' + s.slice(-2)
}
export function prepararRevisao(
  previa: PreviaFolha,
  origem: string,
  ajustes: Record<string, AjusteFolha>
): RevisaoFolha {
  if (!origem) throw new Error('Selecione a conta da empresa.')
  const itens = previa.funcionarios.map((p) => {
    const a = ajustes[p.funcionario_id]
    if (!a?.conta_id) throw new Error('Selecione a conta de ' + p.nome + '.')
    const adiantamento = centavos(a.adiantamento)
    const total = centavos(a.desconto) + adiantamento
    if (total >= centavos(p.bruto))
      throw new Error('O líquido de ' + p.nome + ' precisa ser positivo.')
    if (total > 0 && !a.motivo.trim())
      throw new Error('Informe o motivo das deduções de ' + p.nome + '.')
    return {
      funcionario_id: p.funcionario_id,
      conta_id: a.conta_id,
      desconto: decimal(total),
      adiantamento: decimal(adiantamento),
      motivo: a.motivo.trim() || undefined,
    }
  })
  return { origem, itens }
}
export interface LoteFolha {
  id: string
  inicio: string
  fim?: string
  periodicidade?: TipoFolha
  criado_em: string
  banco_ispb: string | null
  total_bruto: string
}
export interface ContaMascarada {
  id: string
  funcionario_id: string | null
  banco_ispb: string
  tipo: 'corrente' | 'poupanca'
  pix_tipo?: string | null
  final_conta: string
}
export function criarLeituraFolha(cliente: ClienteApi) {
  const base = '/api/v1/relatorios/folha'
  return {
    simular: (id: string, aprovado_em: string, retorno?: RetornoSimulado) =>
      cliente.post<ItemSimulado[]>(base + '/lotes/' + encodeURIComponent(id) + '/simulacao', {
        aprovado_em,
        retorno,
      }),
    reverter: (id: string, aprovado_em: string, motivo: string) =>
      cliente.post<{ id: string }>(base + '/lotes/' + encodeURIComponent(id) + '/reverter', {
        aprovado_em,
        motivo,
      }),
    detalhe: (id: string) => cliente.get<DetalheFolha>(base + '/lotes/' + encodeURIComponent(id)),
    conferir: (id: string, r: RevisaoFolha) =>
      cliente.post<ResumoFolha>(base + '/lotes/' + encodeURIComponent(id) + '/conferir', r),
    aprovar: (id: string, r: RevisaoFolha, confirmacao: ResumoFolha) =>
      cliente.post<ResumoFolha>(base + '/lotes/' + encodeURIComponent(id) + '/aprovar', {
        ...r,
        confirmacao,
      }),
    preparar: (p: Periodo) =>
      cliente.get<FechamentoPeriodo>(base + '/previa', { query: { ...p, preparar: '1' } }),
    fechar: (dados: FechamentoPeriodo) => cliente.post<{ lote_id: string }>(base + '/lotes', dados),
    historico: (pagina = 1, mes?: string) =>
      cliente.get<{ lotes: LoteFolha[]; pagina: number; tem_mais: boolean }>(base + '/lotes', {
        query: { pagina, mes },
      }),
    cadastrarConta: (
      dados: Omit<ContaMascarada, 'id' | 'final_conta' | 'pix_tipo'> & {
        pix?: { tipo: string; valor: string }
        agencia: string
        numero: string
        digito: string
      }
    ) => cliente.post<ContaMascarada>(base + '/contas', dados),
    contas: () => cliente.get<ContaMascarada[]>(base + '/contas'),
    instituicoes: () =>
      cliente.get<
        Array<{
          ispb: string
          nome: string
          codigo: string | null
          modalidades_homologadas: string[]
        }>
      >(base + '/instituicoes'),
  }
}
export type LeituraFolha = ReturnType<typeof criarLeituraFolha>

/** Exportação deliberadamente sem contas, identificadores bancários ou dados de outros funcionários. */
export function documentoFolha(lote: DetalheFolha, pessoa?: string) {
  const aprovacao = lote.aprovacao
  if (!aprovacao?.criado_em) throw new Error('Confira a aprovação antes de emitir o documento.')
  const r = aprovacao.resumo
  const linhas = [
    pessoa ? 'Demonstrativo individual' : 'Relatório de folha aprovada',
    'Competência ' + periodoLote(lote),
    'Lote ' + r.lote_id,
    'Aprovação em ' +
      new Date(aprovacao.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Recife' }) +
      ' (Recife)',
    'Este documento não comprova transferência bancária.',
  ]
  const pessoas = lote.previa.funcionarios.filter(
    (p) => pessoa === undefined || p.funcionario_id === pessoa
  )
  if (!pessoas.length) throw new Error('Funcionário não encontrado neste lote.')
  for (const p of pessoas) {
    const i = r.itens.find((v) => v.funcionario_id === p.funcionario_id)
    if (!i) throw new Error('Confira os itens da folha.')
    linhas.push(
      '',
      p.nome,
      ...p.obras.map((o) => o.nome + ' · Medições ' + o.medicoes + ' · ' + reais(o.bruto)),
      'Bruto ' + reais(i.bruto),
      'Deduções ' +
        reais(i.desconto) +
        ' (adiantamento incluído ' +
        reais(i.adiantamento ?? '0.00') +
        ')'
    )
    if (i.motivo) linhas.push('Motivo · ' + i.motivo)
    linhas.push('Líquido ' + reais(i.liquido))
  }
  if (pessoa === undefined)
    linhas.push(
      '',
      'Totais do lote',
      'Bruto ' + reais(r.bruto),
      'Deduções ' + reais(r.descontos),
      'Líquido ' + reais(r.liquido)
    )
  return linhas.join('\n')
}

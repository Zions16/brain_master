import type { ClienteApi } from './cliente'

export const camposObra = {
  nome: 'Nome da obra',
  cliente: 'Cliente',
  cidade: 'Cidade',
  endereco: 'Endereço',
  tipo: 'Tipo de obra',
  data_inicio: 'Início (AAAA-MM-DD)',
  data_prev_fim: 'Término previsto (AAAA-MM-DD)',
}
export type CampoObra = keyof typeof camposObra
export type CadastroObra = Partial<Record<CampoObra, string>> & { periodicidade?: string }
export function validarObra(d: CadastroObra) {
  const dados = Object.fromEntries(
    Object.entries(d)
      .map(([k, v]) => [k, v.trim()])
      .filter(([, v]) => v)
  ) as CadastroObra
  if (!dados.nome || dados.nome.length < 2)
    throw new Error('Informe o nome da obra com pelo menos dois caracteres.')
  for (const data of [dados.data_inicio, dados.data_prev_fim]) {
    if (
      data &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(data) ||
        !Number.isFinite(Date.parse(data)) ||
        new Date(data).toISOString().slice(0, 10) !== data)
    )
      throw new Error('Confira as datas no formato AAAA-MM-DD.')
  }
  if (dados.data_inicio && dados.data_prev_fim && dados.data_inicio > dados.data_prev_fim)
    throw new Error('O término não pode ser anterior ao início.')
  return dados
}
export type ObraAvanco = CadastroObra & {
  codigo?: string
  id: string
  nome: string
  status: string
  avanco_fisico: number | null
}
export type PainelCampo = {
  obras: (ObraAvanco & { equipe: number; pendentes: number })[]
  equipe: number
  hoje: number
  pendentes: number
  recentes: {
    id: string
    obra: string
    funcionario: string
    servico: string
    quantidade: number
    unidade: string
    data: string
    status: string
  }[]
  semanas: { inicio: string; total: string }[]
  decisoes: {
    obra: string
    funcionario: string
    situacao: string
    motivo: string
    data_alteracao: string
  }[]
}
export function percentual(texto: string) {
  const n = texto.trim().replace(',', '.')
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(n) || Number(n) > 100)
    throw new Error('Informe de 0 a 100 com até duas casas decimais.')
  return Number(n)
}
export type ResumoObra = ObraAvanco & {
  total_pago: number
  total_pendente: number
  total_medicoes: number
  total_funcionarios: number
  total_custo_producao: number
  total_cobranca_producao: number
  progresso_pct: number | null
}
export function criarObras(c: ClienteApi) {
  const base = '/api/v1/obras'
  return {
    gravar: (id: string, d: CadastroObra) =>
      id
        ? c.patch<ObraAvanco>(base + '/' + encodeURIComponent(id), validarObra(d))
        : c.post<ObraAvanco>(base, validarObra(d)),
    resumo: () => c.get<ResumoObra[]>(base + '/resumo'),
    painel: () => c.get<PainelCampo>(base + '/painel-engenheiro'),
    listar: (vinculadas: boolean) => c.get<ObraAvanco[]>(base + (vinculadas ? '/minhas' : '')),
    atualizar: (id: string, texto: string) =>
      c.patch<ObraAvanco>(base + '/' + encodeURIComponent(id), {
        avanco_fisico: percentual(texto),
      }),
  }
}

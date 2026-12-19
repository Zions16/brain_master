import type { ClienteApi } from './cliente'

export interface LoteFolha {
  id: string
  inicio: string
  criado_em: string
  banco_ispb: string | null
  total_bruto: string
}
export interface ContaMascarada {
  id: string
  funcionario_id: string | null
  banco_ispb: string
  tipo: 'corrente' | 'poupanca'
  final_conta: string
}
export function criarLeituraFolha(cliente: ClienteApi) {
  const base = '/api/v1/relatorios/folha'
  return {
    historico: (pagina = 1, mes?: string) =>
      cliente.get<{ lotes: LoteFolha[]; pagina: number; tem_mais: boolean }>(base + '/lotes', { query: { pagina, mes } }),
    contas: () => cliente.get<ContaMascarada[]>(base + '/contas'),
    instituicoes: () => cliente.get<Array<{ ispb: string; nome: string; codigo: string | null; modalidades_homologadas: string[] }>>(base + '/instituicoes'),
  }
}
export type LeituraFolha = ReturnType<typeof criarLeituraFolha>

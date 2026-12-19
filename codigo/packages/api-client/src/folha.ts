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
export type FechamentoMensal = { mes: string; chave: string; previa: PreviaFolha }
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
    preparar: (mes: string) =>
      cliente.get<FechamentoMensal>(base + '/previa', { query: { mes, preparar: '1' } }),
    fechar: (dados: FechamentoMensal) => cliente.post<{ lote_id: string }>(base + '/lotes', dados),
    historico: (pagina = 1, mes?: string) =>
      cliente.get<{ lotes: LoteFolha[]; pagina: number; tem_mais: boolean }>(base + '/lotes', {
        query: { pagina, mes },
      }),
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

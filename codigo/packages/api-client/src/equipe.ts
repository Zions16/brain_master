import type { Convite, UsuarioDaEmpresa } from '@brain-master/contracts'
import type { ClienteApi } from './cliente'

type CodigoEngenheiro = { id: string; nome: string; codigo_acesso: string }
function acessos(cliente: ClienteApi) {
  const engenheiros = '/api/v1/engenheiros'
  const convites = '/api/v1/convites'
  return {
    usuarios: () => cliente.get<UsuarioDaEmpresa[]>('/api/v1/usuarios'),
    engenheiro: (nome: string) => cliente.post<CodigoEngenheiro>(engenheiros, { nome: nome.trim() }),
    renovar: (id: string) => cliente.post<CodigoEngenheiro>(engenheiros + '/' + encodeURIComponent(id) + '/regenerar-token'),
    revogar: (id: string) => cliente.post<void>(engenheiros + '/' + encodeURIComponent(id) + '/revogar-codigo'),
    convites: () => cliente.get<Convite[]>(convites),
    convidar: (email: string, perfil: Convite['perfil']) =>
      cliente.post<Convite>(convites, { email: email.trim().toLowerCase(), perfil }),
    cancelar: (id: string) => cliente.delete<void>(convites + '/' + encodeURIComponent(id)),
  }
}

export const formasEquipe = { POR_PRODUCAO: 'Por produção', DIARIA: 'Diária', HORA: 'Hora', MISTO: 'Misto' }
export type CadastroEquipe = {
  nome: string
  funcao: string
  tipo_pagamento: keyof typeof formasEquipe
  valor_base?: number
}
export type PessoaEquipe = Omit<CadastroEquipe, 'funcao' | 'valor_base'> & {
  id: string
  ativo: boolean
  funcao: string | null
  valor_base: number | null
  obra_ids?: string[]
}
export type Alocacao = {
  id: string
  obra_id: string
  inicio: string
  fim: string | null
  motivo: string | null
}
export function criarEquipe(cliente: ClienteApi) {
  const base = '/api/v1/funcionarios'
  const pessoa = (id: string) => base + '/' + encodeURIComponent(id)
  const vinculos = (id: string) => pessoa(id) + '/alocacoes'
  return {
    acessos: acessos(cliente),
    listar: () => cliente.get<PessoaEquipe[]>(base),
    buscar: (id: string) => cliente.get<PessoaEquipe>(pessoa(id)),
    obras: () => cliente.get<{ id: string; nome: string; status: string }[]>('/api/v1/obras'),
    criar: (dados: CadastroEquipe) => cliente.post<PessoaEquipe & { codigo_acesso: string }>(base, dados),
    editar: (id: string, dados: CadastroEquipe) => cliente.patch<PessoaEquipe>(pessoa(id), dados),
    historico: (id: string) => cliente.get<Alocacao[]>(vinculos(id)),
    vincular: (id: string, obra_id: string, inicio: string) =>
      cliente.post<Alocacao>(vinculos(id), { obra_id, inicio }),
    encerrar: (id: string, vinculo: string, fim: string, motivo: string) =>
      cliente.patch<Alocacao>(vinculos(id) + '/' + encodeURIComponent(vinculo), { fim, motivo: motivo.trim() }),
  }
}

export function dadosEquipe(
  nome: string,
  funcao: string,
  tipo: CadastroEquipe['tipo_pagamento'],
  valor: string
): CadastroEquipe {
  if (nome.trim().length < 2) throw new Error('Informe o nome completo.')
  const dados = { nome: nome.trim(), funcao: funcao.trim(), tipo_pagamento: tipo }
  if (!valor.trim()) return dados
  const numero = valor.trim().replace(',', '.')
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(numero) || Number(numero) <= 0)
    throw new Error('Informe um valor positivo com até duas casas decimais.')
  return { ...dados, valor_base: Number(numero) }
}
export type EquipeApi = ReturnType<typeof criarEquipe>

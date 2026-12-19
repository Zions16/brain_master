import type { ClienteApi } from './cliente'

export const unidadesServico = ['M2', 'ML', 'M3', 'UN', 'KG', 'HORA', 'PECA'] as const
export type UnidadeServico = (typeof unidadesServico)[number]
type Precos = { valor_pagamento: string; valor_cobranca?: string | null }
export type RegistroServico = Precos & {
  id: string
  nome: string
  unidade_medida: UnidadeServico
  ativo: boolean
  tipo_cobranca: 'diaria' | 'empreitada'
}
type Historico = Precos & { motivo: string; vigente_desde: string; autor: string | null }

export function precoTexto(v: string) {
  const n = v.trim().replace(',', '.')
  if (!/^\d{1,10}(\.\d{1,10})?$/.test(n) || !/[1-9]/.test(n))
    throw new Error('Informe um preço positivo com até dez casas decimais, sem separador de milhar.')
  return n
}

export function exibirPreco(v?: string | null) {
  if (!v) return 'Não informado'
  const [inteiro, fracao = ''] = v.split('.')
  return 'R$ ' + inteiro + ',' + fracao.replace(/0+$/, '').padEnd(2, '0')
}

export function criarServicos(cliente: ClienteApi) {
  const base = (obra: string) => '/api/v1/obras/' + encodeURIComponent(obra) + '/servicos'
  const item = (obra: string, id: string) => base(obra) + '/' + encodeURIComponent(id)
  return {
    obras: (vinculadas: boolean) =>
      cliente.get<{ id: string; nome: string; status: string }[]>(
        vinculadas ? '/api/v1/obras/minhas' : '/api/v1/obras'
      ),
    listar: (obra: string) => cliente.get<RegistroServico[]>(base(obra) + '/catalogo'),
    historico: (obra: string, id: string) => cliente.get<Historico[]>(item(obra, id) + '/precos'),
    cadastrar: (
      obra: string,
      nome: string,
      unidade: UnidadeServico,
      tipo: RegistroServico['tipo_cobranca'],
      pagamento: string,
      cobranca: string
    ) =>
      cliente.post<{ id: string }>(base(obra), {
        nome: nome.trim(),
        unidade_medida: unidade,
        tipo_cobranca: tipo,
        valor_pagamento: precoTexto(pagamento),
        valor_cobranca: cobranca.trim() ? precoTexto(cobranca) : undefined,
      }),
    reajustar: (obra: string, id: string, pagamento: string, cobranca: string, motivo: string) => {
      if (!motivo.trim() || !(pagamento.trim() || cobranca.trim()))
        throw new Error('Informe o motivo e pelo menos um novo preço.')
      return cliente.patch<{ id: string }>(item(obra, id), {
        motivo: motivo.trim(),
        valor_pagamento: pagamento.trim() ? precoTexto(pagamento) : undefined,
        valor_cobranca: cobranca.trim() ? precoTexto(cobranca) : undefined,
      })
    },
  }
}

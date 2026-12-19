import type { ClienteApi } from './cliente'
export type Lancamento = {
  funcionario_id: string
  servico_id: string
  quantidade: string
  data: string
  observacao: string
}
export type Medida = {
  id: string
  status: string
  data: string
  quantidade: number
  valor_calculado: number
  funcionario?: { nome: string }
  servico?: { nome: string; unidade_medida: string }
}
export function quantidadeMedida(v: string) {
  const n = v.trim().replace(',', '.')
  if (!/^\d{1,5}(\.\d{1,6})?$/.test(n) || Number(n) <= 0 || Number(n) > 99999)
    throw new Error('Informe uma quantidade positiva até 99999 com no máximo seis casas decimais.')
  return Number(n)
}
export function criarMedicoes(c: ClienteApi) {
  const base = (obra: string) => '/api/v1/obras/' + encodeURIComponent(obra) + '/medicoes'
  return {
    pendentes: () =>
      c.get<(Medida & { obra: { id: string; nome: string } })[]>('/api/v1/medicoes/pendentes'),
    decidir: (obra: string, id: string, acao: 'aprovar' | 'rejeitar', motivo: string) => {
      if (acao === 'rejeitar' && motivo.trim().length < 10)
        throw new Error('Informe pelo menos 10 caracteres para rejeitar.')
      return c.patch<Medida>(
        base(obra) + '/' + encodeURIComponent(id) + '/' + acao,
        acao === 'aprovar' ? {} : { motivo: motivo.trim() }
      )
    },
    equipe: (obra: string) =>
      c.get<{ id: string; nome: string; ativo: boolean }[]>(
        '/api/v1/funcionarios?obra_id=' + encodeURIComponent(obra)
      ),
    listar: (obra: string) => c.get<Medida[]>(base(obra)),
    registrar: (obra: string, d: Lancamento) => {
      if (!d.funcionario_id || !d.servico_id) throw new Error('Selecione funcionário e serviço.')
      const data = new Date(d.data + 'T00:00:00Z')
      if (!Number.isFinite(data.getTime()) || data.toISOString().slice(0, 10) !== d.data)
        throw new Error('Informe uma data válida.')
      return c.post<Medida>(base(obra), {
        ...d,
        quantidade: quantidadeMedida(d.quantidade),
        observacao: d.observacao.trim() || undefined,
      })
    },
  }
}

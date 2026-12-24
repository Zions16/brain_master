import type { ClienteApi } from './cliente'
export type ProducaoPessoal = {
  aprovado: string
  pendente: string
  medicoes: {
    id: string
    obra: string
    servico: string
    data: string
    quantidade: string
    unidade: string
    valor: string
    status: string
  }[]
  pagamentos: {
    id: string
    obra: string
    periodo_inicio: string
    periodo_fim: string
    data_pagamento: string | null
    valor: string
    status: string
  }[]
}
export function reaisPessoais(n: string) {
  const [inteiro, fracao] = n.split('.')
  return (
    'R$ ' + inteiro!.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + (fracao ?? '').padEnd(2, '0')
  )
}
export function mesVizinho(mes: string, passo: number) {
  const d = new Date(mes + '-01T00:00:00Z')
  d.setUTCMonth(d.getUTCMonth() + passo)
  return d.toISOString().slice(0, 7)
}
export type Lancamento = {
  funcionario_id: string
  servico_id: string
  quantidade: string
  data: string
  observacao: string
}
export type EventoMedicao = {
  id: string
  campo_alterado: string
  valor_anterior: string
  valor_novo: string
  motivo: string
  data_alteracao: string
  alterado_por_usuario?: { nome: string }
}
export function resumoEvento(e: EventoMedicao) {
  const valor = (v: string) => v.replace('.', ',').replace(/_/g, ' ')
  if (e.campo_alterado === 'substitui_id') return 'Nova versão criada'
  if (e.campo_alterado === 'substituida_por') return 'Versão substituída'
  const campo =
    e.campo_alterado === 'valor_calculado'
      ? 'Valor (R$)'
      : e.campo_alterado === 'quantidade'
        ? 'Quantidade'
        : 'Situação'
  return (
    campo + ' · ' + (e.valor_anterior ? valor(e.valor_anterior) + ' → ' : '') + valor(e.valor_novo)
  )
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
    pessoal: (mes: string) =>
      c.get<ProducaoPessoal>('/api/v1/funcionarios/me/producao?mes=' + encodeURIComponent(mes)),
    historico: (obra: string, id: string) =>
      c.get<EventoMedicao[]>(base(obra) + '/' + encodeURIComponent(id) + '/historico'),
    corrigir: (obra: string, m: Medida, texto: string, motivo: string) => {
      const quantidade = quantidadeMedida(texto)
      if (quantidade === Number(m.quantidade))
        throw new Error('Informe uma quantidade diferente da original.')
      if (motivo.trim().length < 10)
        throw new Error('Descreva o motivo com pelo menos 10 caracteres.')
      return c.patch<Medida>(base(obra) + '/' + encodeURIComponent(m.id) + '/corrigir', {
        quantidade,
        motivo: motivo.trim(),
      })
    },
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

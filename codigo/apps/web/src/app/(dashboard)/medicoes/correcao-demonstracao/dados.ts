// Dados FICTÍCIOS da demonstração da correção em versões (RN-003 / D1).
// Não vêm de nenhum banco: servem só para visualizar o fluxo aprovado.
import type { StatusMedicao } from '@/data/types'

export const CONTEXTO = {
  obra: 'Residencial Aurora (fictício)',
  funcionario: 'Carlos Andrade (fictício)',
  servico: 'Alvenaria de vedação',
  dataExecucao: '2026-11-30',
  precoUnitario: 28,
  unidade: 'M2' as const,
}

export interface Versao {
  versao: number
  numero: number
  status: StatusMedicao
  quantidade: number
  valor: number
  substitui?: number
  criadaPor: string
  criadaEm: string
  aprovadaPor?: string
  aprovadaEm?: string
  corrigidaEm?: string
  justificativa: string
}

export const VERSOES: Versao[] = [
  {
    versao: 1,
    numero: 1041,
    status: 'corrigida',
    quantidade: 10,
    valor: 280,
    criadaPor: 'Eng. Paula Ramos',
    criadaEm: '2026-12-01T08:40',
    aprovadaPor: 'Marcos Lima (gestor)',
    aprovadaEm: '2026-12-01T10:12',
    corrigidaEm: '2026-12-02T09:05',
    justificativa: 'Registrada em campo pelo engenheiro.',
  },
  {
    versao: 2,
    numero: 1042,
    status: 'corrigida',
    quantidade: 12,
    valor: 336,
    substitui: 1041,
    criadaPor: 'Eng. Paula Ramos',
    criadaEm: '2026-12-02T09:05',
    corrigidaEm: '2026-12-03T14:20',
    justificativa: 'Recontagem no local: a parede do eixo B tinha 12 m², não 10 m².',
  },
  {
    versao: 3,
    numero: 1043,
    status: 'ativa',
    quantidade: 11,
    valor: 308,
    substitui: 1042,
    criadaPor: 'Eng. Paula Ramos',
    criadaEm: '2026-12-03T14:20',
    aprovadaPor: 'Marcos Lima (gestor)',
    aprovadaEm: '2026-12-03T16:45',
    justificativa: 'Descontado o vão da janela (1 m²) que entrou na contagem anterior.',
  },
]

export type TipoEvento = 'registrada' | 'aprovada' | 'corrigida' | 'nova_versao'

export interface Evento {
  numero: number
  tipo: TipoEvento
  autor: string
  em: string
  detalhe?: string
  motivo: string
}

// Histórico append-only das três versões, em ordem cronológica.
export const HISTORICO: Evento[] = [
  { numero: 1041, tipo: 'registrada', autor: 'Eng. Paula Ramos', em: '2026-12-01T08:40', detalhe: '10 m² · R$ 280,00', motivo: 'Registrada em campo pelo engenheiro.' },
  { numero: 1041, tipo: 'aprovada', autor: 'Marcos Lima (gestor)', em: '2026-12-01T10:12', motivo: 'Conferida na vistoria da manhã.' },
  { numero: 1041, tipo: 'corrigida', autor: 'Eng. Paula Ramos', em: '2026-12-02T09:05', detalhe: 'quantidade 10 → 12 m² · substituída pela #1042', motivo: 'Recontagem no local: a parede do eixo B tinha 12 m², não 10 m².' },
  { numero: 1042, tipo: 'nova_versao', autor: 'Eng. Paula Ramos', em: '2026-12-02T09:05', detalhe: 'substitui a #1041 · aguardando aprovação', motivo: 'Recontagem no local: a parede do eixo B tinha 12 m², não 10 m².' },
  { numero: 1042, tipo: 'corrigida', autor: 'Eng. Paula Ramos', em: '2026-12-03T14:20', detalhe: 'quantidade 12 → 11 m² · substituída pela #1043', motivo: 'Descontado o vão da janela (1 m²) que entrou na contagem anterior.' },
  { numero: 1043, tipo: 'nova_versao', autor: 'Eng. Paula Ramos', em: '2026-12-03T14:20', detalhe: 'substitui a #1042 · aguardando aprovação', motivo: 'Descontado o vão da janela (1 m²) que entrou na contagem anterior.' },
  { numero: 1043, tipo: 'aprovada', autor: 'Marcos Lima (gestor)', em: '2026-12-03T16:45', motivo: 'Conferido com a planta e a foto da frente de serviço.' },
]

import { Ban, CheckCircle2, Clock3, GitCompareArrows, PauseCircle, CircleDot, Archive, XCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { StatusMedicao, StatusObra, StatusPagamento, StatusAssinatura } from '@/data/types'

// Status sempre com ícone + rótulo (nunca só cor).

const MEDICAO: Record<StatusMedicao, { label: string; tone: 'success' | 'warning' | 'violet' | 'danger'; icon: React.ElementType }> = {
  ativa: { label: 'Aprovada', tone: 'success', icon: CheckCircle2 },
  pendente_aprovacao: { label: 'Pendente', tone: 'warning', icon: Clock3 },
  corrigida: { label: 'Corrigida', tone: 'violet', icon: GitCompareArrows },
  cancelada: { label: 'Cancelada', tone: 'danger', icon: Ban },
}

export const STATUS_MEDICAO_LABEL: Record<StatusMedicao, string> = {
  ativa: 'Aprovada',
  pendente_aprovacao: 'Pendente de aprovação',
  corrigida: 'Corrigida (substituída)',
  cancelada: 'Cancelada',
}

export function MedicaoStatus({ status }: { status: StatusMedicao }) {
  const s = MEDICAO[status]
  return (
    <Badge tone={s.tone}>
      <s.icon size={12} aria-hidden />
      {s.label}
    </Badge>
  )
}

const PAGAMENTO: Record<StatusPagamento, { label: string; tone: 'success' | 'warning' | 'neutral'; icon: React.ElementType }> = {
  realizado: { label: 'Pago', tone: 'success', icon: CheckCircle2 },
  pendente: { label: 'Pendente', tone: 'warning', icon: Clock3 },
  cancelado: { label: 'Cancelado', tone: 'neutral', icon: XCircle },
}

export function PagamentoStatus({ status }: { status: StatusPagamento }) {
  const s = PAGAMENTO[status]
  return (
    <Badge tone={s.tone}>
      <s.icon size={12} aria-hidden />
      {s.label}
    </Badge>
  )
}

const OBRA: Record<StatusObra, { label: string; tone: 'success' | 'warning' | 'neutral'; icon: React.ElementType }> = {
  ativa: { label: 'Em andamento', tone: 'success', icon: CircleDot },
  pausada: { label: 'Pausada', tone: 'warning', icon: PauseCircle },
  encerrada: { label: 'Encerrada', tone: 'neutral', icon: Archive },
}

export function ObraStatus({ status }: { status: StatusObra }) {
  const s = OBRA[status]
  return (
    <Badge tone={s.tone}>
      <s.icon size={12} aria-hidden />
      {s.label}
    </Badge>
  )
}

const ASSINATURA: Record<StatusAssinatura, { label: string; tone: 'success' | 'warning' | 'danger' | 'info' }> = {
  trial: { label: 'Período de teste', tone: 'info' },
  active: { label: 'Ativa', tone: 'success' },
  past_due: { label: 'Pagamento pendente', tone: 'danger' },
  canceled: { label: 'Cancelada', tone: 'warning' },
}

export function AssinaturaStatus({ status }: { status: StatusAssinatura }) {
  const s = ASSINATURA[status]
  return <Badge tone={s.tone}>{s.label}</Badge>
}

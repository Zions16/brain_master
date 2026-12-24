import * as React from 'react'
import type { Assinatura, Obra, Pagamento, StatusMedicao } from '@brain-master/demo'
import { Selo } from '@/components/ui'

export function SeloMedicao({ status }: { status: StatusMedicao }) {
  if (status === 'ativa') return <Selo tom="sucesso" icone="check">Aprovada</Selo>
  if (status === 'pendente_aprovacao') return <Selo tom="alerta" icone="clock">Pendente</Selo>
  if (status === 'corrigida') return <Selo tom="info" icone="corner-up-right">Corrigida</Selo>
  return <Selo tom="neutro" icone="x">Cancelada</Selo>
}

export function SeloPagamento({ status }: { status: Pagamento['status'] }) {
  if (status === 'realizado') return <Selo tom="sucesso" icone="check">Pago</Selo>
  if (status === 'pendente') return <Selo tom="alerta" icone="clock">Pendente</Selo>
  return <Selo tom="neutro" icone="x">Cancelado</Selo>
}

export function SeloObra({ status }: { status: Obra['status'] }) {
  if (status === 'ativa') return <Selo tom="sucesso" icone="activity">Em andamento</Selo>
  if (status === 'pausada') return <Selo tom="alerta" icone="pause">Pausada</Selo>
  return <Selo tom="neutro" icone="flag">Encerrada</Selo>
}

export function SeloAssinatura({ status }: { status: Assinatura['status'] }) {
  if (status === 'active') return <Selo tom="sucesso" icone="check">Ativa</Selo>
  if (status === 'trial') return <Selo tom="info" icone="clock">Período de teste</Selo>
  if (status === 'past_due') return <Selo tom="perigo" icone="alert-triangle">Pagamento em atraso</Selo>
  return <Selo tom="neutro" icone="x">Cancelada</Selo>
}

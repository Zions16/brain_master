'use client'
import { PageHeader } from '@/components/layout/PageHeader'
import { PagamentosLista } from '@/components/domain/pagamentos'

export default function PagamentosPage() {
  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Pagamentos"
        description="Pagamentos gerados nos fechamentos. Marque como realizado quando o valor for transferido ao funcionário."
        breadcrumbs={[{ label: 'Financeiro', href: '/financeiro' }, { label: 'Pagamentos' }]}
      />
      <PagamentosLista filtroInicial="pendente" />
    </div>
  )
}

'use client'
import { PageHeader } from '@/components/layout/PageHeader'
import { ObraForm } from '@/components/domain/obras'

export default function NovaObraPage() {
  return (
    <div className="mx-auto max-w-4xl animate-fade-in">
      <PageHeader
        title="Nova obra"
        description="Depois de cadastrar, adicione os serviços com os preços pagos por unidade e vincule a equipe."
        breadcrumbs={[{ label: 'Obras', href: '/obras' }, { label: 'Nova obra' }]}
      />
      <ObraForm />
    </div>
  )
}

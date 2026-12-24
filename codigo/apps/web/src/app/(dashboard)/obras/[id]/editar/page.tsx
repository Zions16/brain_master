'use client'
import { PageHeader } from '@/components/layout/PageHeader'
import { ObraForm } from '@/components/domain/obras'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { useObra } from '@/data/hooks'

export default function EditarObraPage({ params }: { params: { id: string } }) {
  const { data: o, isLoading, error } = useObra(params.id)
  if (error) return <ErroCarregar erro={error} />
  return (
    <div className="mx-auto max-w-4xl animate-fade-in">
      <PageHeader
        title="Editar obra"
        description="Alterações de dados cadastrais não mudam medições nem pagamentos já registrados."
        breadcrumbs={[{ label: 'Obras', href: '/obras' }, { label: o?.nome ?? '...', href: `/obras/${params.id}` }, { label: 'Editar' }]}
      />
      {isLoading || !o ? <CardLoading /> : <ObraForm obra={o} />}
    </div>
  )
}

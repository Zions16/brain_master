'use client'
import { useRouter } from 'next/navigation'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/card'
import { FuncionarioForm } from '@/components/domain/funcionarios'

import { MODO_DEMONSTRACAO } from '@/data'
import { EquipeReal } from '@/components/domain/EquipeReal'

export default function NovoFuncionarioPage() {
  return MODO_DEMONSTRACAO ? <NovoFuncionarioPageDemo /> : <EquipeReal id="novo" />
}

function NovoFuncionarioPageDemo() {
  const router = useRouter()
  return (
    <div className="mx-auto max-w-3xl animate-fade-in">
      <PageHeader
        title="Novo funcionário"
        description="Ao salvar, o funcionário recebe um código de acesso (FUN-00000) para ver a própria produção."
        breadcrumbs={[{ label: 'Funcionários', href: '/funcionarios' }, { label: 'Novo' }]}
      />
      <Card className="p-5 sm:p-6">
        <FuncionarioForm onSalvo={(f) => router.push(`/funcionarios/${f.id}`)} onCancelar={() => router.back()} />
      </Card>
    </div>
  )
}

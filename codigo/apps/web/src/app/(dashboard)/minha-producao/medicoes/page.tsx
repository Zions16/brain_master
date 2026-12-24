'use client'
import {MODO_DEMONSTRACAO} from '@/data'
import {PessoalApi} from '@/components/domain/PessoalApi'
import { PageHeader } from '@/components/layout/PageHeader'
import { MedicoesExplorer } from '@/components/domain/medicoes-lista'
import { useAuthStore } from '@/store/auth'

export default function MinhasMedicoesPage() {
  return MODO_DEMONSTRACAO ? <Demo /> : <PessoalApi aba="medicoes" />
}

function Demo() {
  const id = useAuthStore((s) => s.usuario?.id ?? '')
  return (
    <div className="mx-auto max-w-5xl animate-fade-in">
      <PageHeader title="Minhas medições" description="Tudo o que foi medido da sua produção. Medições corrigidas mostram o valor antigo riscado." breadcrumbs={[{ label: 'Minha produção', href: '/minha-producao' }, { label: 'Medições' }]} />
      <MedicoesExplorer funcionarioId={id} hrefMedicao={null} />
    </div>
  )
}

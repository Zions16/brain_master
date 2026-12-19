'use client'
import {MODO_DEMONSTRACAO} from '@/data'
import {PessoalApi} from '@/components/domain/PessoalApi'
import { PageHeader } from '@/components/layout/PageHeader'
import { PagamentosLista } from '@/components/domain/pagamentos'
import { useAuthStore } from '@/store/auth'

export default function MeusPagamentosPage() {
  return MODO_DEMONSTRACAO ? <Demo /> : <PessoalApi aba="pagamentos" />
}

function Demo() {
  const id = useAuthStore((s) => s.usuario?.id ?? '')
  return (
    <div className="mx-auto max-w-5xl animate-fade-in">
      <PageHeader title="Meus pagamentos" description="Pagamentos de cada período fechado. Pendente significa que o valor já foi fechado e será pago." breadcrumbs={[{ label: 'Minha produção', href: '/minha-producao' }, { label: 'Pagamentos' }]} />
      <PagamentosLista funcionarioId={id} acoes={false} />
    </div>
  )
}

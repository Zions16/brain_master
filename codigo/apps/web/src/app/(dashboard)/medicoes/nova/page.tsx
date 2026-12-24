'use client'
import { MODO_DEMONSTRACAO } from '@/data'
import { MedicoesApi } from '@/components/domain/MedicoesApi'
import { useAuthStore } from '@/store/auth'
import * as React from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { CheckCircle2, Clock3 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { MedicaoForm } from '@/components/domain/medicoes'
import type { MedicaoView } from '@/data'
import { brl, qtd } from '@/lib/format'

function Conteudo() {
  const sp = useSearchParams()
  const u = useAuthStore(s => s.usuario)
  if (!MODO_DEMONSTRACAO) return <MedicoesApi key={u?.empresa_id+':'+u?.id+':'+u?.perfil} inicial={sp.get('obra') ?? ''} />
  return <Demo />
}

function Demo() {
  const sp = useSearchParams()
  const obra = sp.get('obra') ?? undefined
  const [ultima, setUltima] = React.useState<MedicaoView | null>(null)
  return (
    <div className="mx-auto max-w-5xl animate-fade-in">
      <PageHeader
        title="Nova medição"
        description="Registre o que foi produzido. O valor é calculado pelo preço vigente do serviço e fica congelado na medição."
        breadcrumbs={[{ label: 'Medições', href: '/medicoes' }, { label: 'Nova medição' }]}
      />
      {ultima && (
        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center" role="status">
          {ultima.status === 'ativa' ? <CheckCircle2 size={20} className="shrink-0 text-emerald-700" aria-hidden /> : <Clock3 size={20} className="shrink-0 text-amber-700" aria-hidden />}
          <p className="flex-1 text-sm text-emerald-950">
            <strong>Medição #{ultima.numero}</strong> registrada: {ultima.funcionario_nome}, {qtd(ultima.quantidade, ultima.unidade)} de {ultima.servico_nome.toLowerCase()}, {brl(ultima.valor_calculado)}.{' '}
            {ultima.status === 'ativa' ? 'Já conta para o pagamento.' : 'Aguardando aprovação do gestor.'}
          </p>
          <Button asChild variant="secondary" size="sm">
            <Link href={`/medicoes/${ultima.id}`}>Ver medição</Link>
          </Button>
        </div>
      )}
      <Card className="p-5 sm:p-6">
        <MedicaoForm obraInicial={obra} key={obra} onCriada={setUltima} />
      </Card>
    </div>
  )
}

export default function NovaMedicaoPage() {
  return (
    <React.Suspense fallback={null}>
      <Conteudo />
    </React.Suspense>
  )
}

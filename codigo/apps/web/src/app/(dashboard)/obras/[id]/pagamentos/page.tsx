'use client'
import Link from 'next/link'
import { Info, ListChecks } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PagamentosLista } from '@/components/domain/pagamentos'

export default function ObraPagamentosPage({ params }: { params: { id: string } }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-card sm:flex-row sm:items-center">
        <Info size={18} className="shrink-0 text-zinc-500" aria-hidden />
        <p className="flex-1 text-[13px] leading-snug text-zinc-700">Pagamentos são gerados no fechamento do período, a partir das medições aprovadas. Só medições aprovadas entram no cálculo.</p>
        <Button asChild variant="secondary" size="sm">
          <Link href={`/fechamento?obra=${params.id}`}>
            <ListChecks size={15} aria-hidden /> Fechar período desta obra
          </Link>
        </Button>
      </div>
      <PagamentosLista obraId={params.id} />
    </div>
  )
}

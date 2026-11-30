'use client'
import Link from 'next/link'
import { XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

// Página de retorno quando o checkout do Stripe é abandonado.
export default function BillingCanceladoPage() {
  return (
    <Card className="mx-auto mt-10 max-w-md p-8 text-center animate-fade-in">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-600">
        <XCircle size={28} aria-hidden />
      </span>
      <h1 className="mt-5 font-display text-2xl font-bold text-zinc-900">Checkout não concluído</h1>
      <p className="mt-2 text-sm leading-relaxed text-zinc-600">Nenhuma cobrança foi feita. Você pode escolher um plano quando quiser.</p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button asChild variant="secondary"><Link href="/dashboard">Voltar ao painel</Link></Button>
        <Button asChild variant="primary"><Link href="/billing/planos">Ver planos</Link></Button>
      </div>
    </Card>
  )
}

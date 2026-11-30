'use client'
import Link from 'next/link'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

// Página de retorno do checkout do Stripe (rota usada pela API em APP_URL/billing/sucesso).
export default function BillingSucessoPage() {
  return (
    <Card className="mx-auto mt-10 max-w-md p-8 text-center animate-fade-in">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
        <CheckCircle2 size={28} aria-hidden />
      </span>
      <h1 className="mt-5 font-display text-2xl font-bold text-zinc-900">Assinatura confirmada</h1>
      <p className="mt-2 text-sm leading-relaxed text-zinc-600">Seu período de teste começou. Nenhuma cobrança é feita até o fim do teste.</p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button asChild variant="secondary"><Link href="/billing">Ver assinatura</Link></Button>
        <Button asChild variant="primary"><Link href="/obras">Ir para obras <ArrowRight size={15} aria-hidden /></Link></Button>
      </div>
    </Card>
  )
}

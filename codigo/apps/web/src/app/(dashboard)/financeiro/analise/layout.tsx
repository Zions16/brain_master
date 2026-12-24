'use client'
import Link from 'next/link'
import { GitCompareArrows } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { AbasAnalise, AnaliseFiltroProvider, SeloDemo } from '@/components/domain/analise-financeira'

// Os filtros ficam neste layout: trocar de aba mantém período, obra e funcionário.
export default function AnaliseFinanceiraLayout({ children }: { children: React.ReactNode }) {
  return (
    <AnaliseFiltroProvider>
      <div className="animate-fade-in">
        <PageHeader
          breadcrumbs={[{ label: 'Financeiro', href: '/financeiro' }, { label: 'Análise financeira' }]}
          title="Análise financeira"
          description="Receita, custos, lucro e pagamentos da empresa, por obra e por funcionário. Só medições vigentes entram no cálculo."
          meta={<SeloDemo />}
          actions={
            <Button asChild variant="secondary">
              <Link href="/medicoes/correcao-demonstracao"><GitCompareArrows size={16} aria-hidden /> Como correções entram no cálculo</Link>
            </Button>
          }
        />
        <AbasAnalise />
        {children}
      </div>
    </AnaliseFiltroProvider>
  )
}

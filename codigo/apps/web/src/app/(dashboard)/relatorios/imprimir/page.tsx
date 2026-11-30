'use client'
import * as React from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/misc'
import { RelatorioConteudo } from '@/components/domain/relatorio-conteudo'
import { TIPOS_RELATORIO, useRelatorioFiltros, type TipoRelatorio } from '@/components/domain/relatorios'
import { brl, dataHora } from '@/lib/format'

function Conteudo() {
  const sp = useSearchParams()
  const tipo = (sp.get('tipo') as TipoRelatorio) ?? 'producao'
  const { data: d, isLoading } = useRelatorioFiltros({ inicio: sp.get('inicio') ?? undefined, fim: sp.get('fim') ?? undefined, obra_id: sp.get('obra') ?? '', funcionario_id: sp.get('func') ?? '' })
  const info = TIPOS_RELATORIO.find((t) => t.value === tipo)!
  const agora = React.useMemo(() => new Date().toISOString().slice(0, 16), [])
  return (
    <div>
      <div className="no-print mb-5 flex items-center justify-between gap-3">
        <Button asChild variant="ghost"><Link href="/relatorios"><ArrowLeft size={16} aria-hidden /> Voltar<span className="hidden sm:inline"> aos relatórios</span></Link></Button>
        <Button variant="primary" onClick={() => window.print()}><Printer size={16} aria-hidden /> Imprimir<span className="hidden sm:inline"> ou salvar PDF</span></Button>
      </div>
      <article className="print-area mx-auto max-w-5xl rounded-xl border border-zinc-200 bg-white p-6 shadow-card sm:p-10">
        <header className="mb-6 flex flex-col gap-3 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-brand-700">{d?.empresa ?? 'Construtora'}</p>
            <h1 className="font-display text-2xl font-bold text-zinc-900">{info.titulo}</h1>
            <p className="text-sm text-zinc-600">{info.descricao}</p>
          </div>
          {d && (
            <dl className="num text-sm sm:text-right">
              <div><dt className="inline text-zinc-500">Período </dt><dd className="inline font-semibold text-zinc-900">{d.rotulo}</dd></div>
              <div><dt className="inline text-zinc-500">Total aprovado </dt><dd className="inline font-semibold text-zinc-900">{brl(d.totais.custo)}</dd></div>
              <div><dt className="inline text-zinc-500">Emitido </dt><dd className="inline text-zinc-900">{dataHora(agora)}</dd></div>
            </dl>
          )}
        </header>
        {isLoading || !d ? <Skeleton className="h-96 w-full" /> : <RelatorioConteudo tipo={tipo} d={d} impressao />}
        <footer className="mt-8 border-t border-zinc-200 pt-4 text-xs text-zinc-500">Brain Master · documento demonstrativo com dados fictícios. Valores consideram apenas medições aprovadas.</footer>
      </article>
    </div>
  )
}

export default function ImprimirRelatorioPage() {
  return (
    <React.Suspense fallback={null}>
      <Conteudo />
    </React.Suspense>
  )
}

import * as React from 'react'
import { CheckCircle2 } from 'lucide-react'
import { BrandMark } from './Sidebar'

const PONTOS = [
  'Medição por funcionário e serviço, com valor calculado na hora',
  'Correções com motivo e histórico. Nenhuma medição é apagada',
  'Fechamento do período e folha por produção sem planilha',
]

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 min-h-[100dvh] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside className="relative hidden overflow-hidden bg-zinc-950 p-10 text-white lg:flex lg:flex-col">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '44px 44px' }}
          aria-hidden
        />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-[420px] w-[420px] rounded-full bg-brand-500/20 blur-3xl" aria-hidden />
        <div className="relative">
          <BrandMark />
        </div>
        <div className="relative mt-auto max-w-md">
          <h2 className="font-display text-[34px] font-bold leading-[1.1] tracking-tight">
            Do canteiro ao pagamento, <span className="text-brand-400">sem planilha.</span>
          </h2>
          <ul className="mt-8 space-y-3.5">
            {PONTOS.map((p) => (
              <li key={p} className="flex gap-3 text-[15px] leading-snug text-zinc-300">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand-400" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
        {process.env.NEXT_PUBLIC_DATA_MODE !== 'api' && (
          <p className="relative mt-12 text-xs text-zinc-400">Versão de demonstração. Dados fictícios.</p>
        )}
      </aside>
      <main className="flex items-center justify-center bg-white px-5 py-10 sm:px-10">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 lg:hidden">
            <span className="inline-block rounded-xl bg-zinc-950 p-2.5">
              <BrandMark />
            </span>
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}

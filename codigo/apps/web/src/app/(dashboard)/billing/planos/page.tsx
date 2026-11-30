'use client'
import * as React from 'react'
import { Check } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogBody, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { PLANOS } from '@/components/domain/planos'
import { useAssinatura, useRepoMutation } from '@/data/hooks'
import { brl } from '@/lib/format'
import { cn } from '@/lib/utils'

export default function PlanosPage() {
  const { data: a } = useAssinatura()
  const [alvo, setAlvo] = React.useState<(typeof PLANOS)[number] | null>(null)
  const trocar = useRepoMutation('trocarPlano', { sucesso: (r) => `Plano alterado para ${r.plano === 'pro' ? 'Pro' : 'Starter'} (simulação)`, onSuccess: () => setAlvo(null) })
  const obras = a?.obras_ativas ?? 0
  return (
    <div className="animate-fade-in">
      <PageHeader title="Planos" description="Preço por obra ativa. Sem contrato de longo prazo. 14 dias grátis para começar." breadcrumbs={[{ label: 'Assinatura', href: '/billing' }, { label: 'Planos' }]} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        {PLANOS.map((p) => {
          const atual = a?.plano === p.id
          return (
            <section key={p.id} className={cn('relative flex flex-col rounded-2xl border bg-white p-6 shadow-card', p.destaque ? 'border-zinc-900 ring-1 ring-zinc-900' : 'border-zinc-200')}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-zinc-900">{p.nome}</h2>
                {atual ? <Badge tone="dark">Plano atual</Badge> : p.destaque ? <Badge tone="brand">Mais escolhido</Badge> : null}
              </div>
              <p className="mt-1 text-sm text-zinc-600">{p.descricao}</p>
              <p className="mt-5">
                <span className="num font-display text-4xl font-bold text-zinc-900">{p.preco ? brl(p.preco) : 'Sob consulta'}</span>
              </p>
              <p className="text-[13px] text-zinc-500">{p.periodo}</p>
              {p.preco && obras > 0 && <p className="num mt-2 text-[13px] text-zinc-700">Com suas {obras} obras ativas: <strong>{brl(p.preco * obras)}/mês</strong></p>}
              <ul className="mt-6 space-y-2.5 border-t border-zinc-100 pt-5">
                {p.recursos.map((r) => (
                  <li key={r} className="flex gap-2.5 text-sm text-zinc-700"><Check size={16} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden />{r}</li>
                ))}
              </ul>
              <div className="mt-6">
                {atual ? (
                  <Button variant="secondary" className="w-full" disabled>Seu plano</Button>
                ) : p.preco ? (
                  <Button variant={p.destaque ? 'primary' : 'dark'} className="w-full" onClick={() => setAlvo(p)}>{a?.plano === 'starter' ? 'Fazer upgrade' : 'Mudar para ' + p.nome}</Button>
                ) : (
                  <Button variant="secondary" className="w-full" onClick={() => toast('Contato comercial', { description: 'Na versão final este botão abre o formulário de vendas.' })}>Falar com vendas</Button>
                )}
              </div>
            </section>
          )
        })}
      </div>
      <Dialog open={!!alvo} onOpenChange={(v) => !v && setAlvo(null)}>
        {alvo && (
          <DialogContent title={`Mudar para o plano ${alvo.nome}`} description="A diferença é calculada proporcionalmente na próxima fatura.">
            <DialogBody>
              <div className="num flex justify-between rounded-lg bg-zinc-50 p-4 text-sm"><span>{obras} obras ativas × {brl(alvo.preco ?? 0)}</span><strong>{brl((alvo.preco ?? 0) * obras)}/mês</strong></div>
              <p className="text-xs text-zinc-500">Demonstração: nenhuma cobrança é feita e o Stripe não é acionado.</p>
            </DialogBody>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setAlvo(null)}>Cancelar</Button>
              <Button variant="primary" loading={trocar.isPending} onClick={() => trocar.mutate([alvo.id as 'starter' | 'pro'])}>Confirmar mudança</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}

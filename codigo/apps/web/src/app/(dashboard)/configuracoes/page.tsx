'use client'
import * as React from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import { Building, CalendarRange, RotateCcw, Rocket, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Field, Input, Select } from '@/components/ui/form'
import { Dialog, DialogBody, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { useEmpresa } from '@/data/hooks'
import { repo } from '@/data'

export default function ConfiguracoesPage() {
  const qc = useQueryClient()
  const { data: e } = useEmpresa()
  const [restaurar, setRestaurar] = React.useState(false)
  const [carregando, setCarregando] = React.useState(false)
  const salvar = (ev: React.FormEvent) => { ev.preventDefault(); toast.success('Configurações salvas (simulação)', { description: 'Nesta versão nada é enviado ao servidor.' }) }
  return (
    <div className="mx-auto max-w-3xl animate-fade-in">
      <PageHeader title="Configurações" description="Dados da empresa e padrões usados nas obras novas." />
      <Card>
        <CardHeader title="Empresa" icon={Building} />
        <form onSubmit={salvar} className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <Field label="Razão social" htmlFor="c-nome" className="sm:col-span-2"><Input id="c-nome" defaultValue={e?.nome} key={e?.nome} /></Field>
          <Field label="CNPJ" htmlFor="c-cnpj"><Input id="c-cnpj" defaultValue={e?.cnpj} key={e?.cnpj} className="num" /></Field>
          <Field label="Cidade" htmlFor="c-cid"><Input id="c-cid" defaultValue={e?.cidade} key={e?.cidade} /></Field>
          <div className="flex justify-end sm:col-span-2"><Button type="submit" variant="primary">Salvar</Button></div>
        </form>
      </Card>
      <Card className="mt-6">
        <CardHeader title="Padrões de medição e pagamento" icon={CalendarRange} />
        <form onSubmit={salvar} className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <Field label="Periodicidade padrão para obras novas" htmlFor="c-per" hint="Cada obra pode ter a sua (RN-012)."><Select id="c-per" defaultValue="quinzenal"><option value="semanal">Semanal</option><option value="quinzenal">Quinzenal</option><option value="mensal">Mensal</option></Select></Field>
          <Field label="Medições do engenheiro" htmlFor="c-apr" hint="Regra RN-005, não configurável."><Select id="c-apr" disabled defaultValue="sempre"><option value="sempre">Sempre exigem aprovação do gestor</option></Select></Field>
          <div className="flex items-start gap-2.5 rounded-lg bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-600 sm:col-span-2"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden />Regras fixas do produto: medições nunca são apagadas, correções exigem motivo, pagamento realizado é definitivo e reajustes de preço não são retroativos.</div>
          <div className="flex justify-end sm:col-span-2"><Button type="submit" variant="primary">Salvar</Button></div>
        </form>
      </Card>
      <Card className="mt-6">
        <CardHeader title="Demonstração" description="Ferramentas desta versão demonstrativa." icon={Rocket} />
        <div className="flex flex-col gap-2 p-5 sm:flex-row">
          <Button asChild variant="secondary"><Link href="/onboarding"><Rocket size={16} aria-hidden /> Refazer configuração inicial</Link></Button>
          <Button variant="secondary" onClick={() => setRestaurar(true)}><RotateCcw size={16} aria-hidden /> Restaurar dados da demo</Button>
        </div>
      </Card>
      <Dialog open={restaurar} onOpenChange={setRestaurar}>
        <DialogContent title="Restaurar dados da demonstração?" description="Todas as medições, correções, pagamentos e cadastros feitos neste navegador serão descartados." icon={RotateCcw} tone="danger" size="sm">
          <DialogBody><p className="text-sm text-zinc-700">A base volta ao estado inicial com dados fictícios. Isso não afeta nenhum sistema real.</p></DialogBody>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRestaurar(false)}>Cancelar</Button>
            <Button variant="danger" loading={carregando} onClick={async () => { setCarregando(true); await repo.restaurarDemo(); qc.invalidateQueries(); setCarregando(false); setRestaurar(false); toast.success('Dados da demonstração restaurados') }}>Restaurar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

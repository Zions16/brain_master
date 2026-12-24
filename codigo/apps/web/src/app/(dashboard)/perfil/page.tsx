'use client'
import * as React from 'react'
import { Bell, KeyRound, ShieldCheck, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Field, Input } from '@/components/ui/form'
import { Avatar } from '@/components/ui/misc'
import { PERFIL_DESCRICAO, PERFIL_LABEL } from '@/lib/perfis'
import { useAuthStore } from '@/store/auth'
import { useRouter } from 'next/navigation'
import { MODO_DEMONSTRACAO } from '@/data'
import { obterPerfilCompleto, sair, type PerfilApi } from '@/lib/sessao'
import { cn } from '@/lib/utils'

function Interruptor({ id, label, descricao, padrao }: { id: string; label: string; descricao: string; padrao: boolean }) {
  const [on, setOn] = React.useState(padrao)
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div><p id={`${id}-l`} className="text-sm font-medium text-zinc-900">{label}</p><p className="text-xs text-zinc-500">{descricao}</p></div>
      <button type="button" role="switch" aria-checked={on} aria-labelledby={`${id}-l`} onClick={() => setOn(!on)} className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200', on ? 'bg-zinc-900' : 'bg-zinc-300')}>
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ease-out', on ? 'translate-x-[22px]' : 'translate-x-0.5')} />
      </button>
    </div>
  )
}

export default function PerfilPage() {
  const router = useRouter()
  async function encerrarTodas() {
    await fetch('/api/proxy/auth/sessoes/encerrar-todas', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined)
    await sair()
    toast.success('Todas as sessões foram encerradas')
    router.push('/login')
  }

  const u = useAuthStore((s) => s.usuario)
  const [nome, setNome] = React.useState(u?.nome ?? '')
  // modo api: dados reais do servidor (empresa, e-mail)
  const [real, setReal] = React.useState<PerfilApi | null>(null)
  React.useEffect(() => {
    void obterPerfilCompleto().then(setReal)
  }, [])
  if (!u) return null
  const empresaNome = MODO_DEMONSTRACAO ? 'Construtora Vale Norte' : (real?.empresa.nome ?? '')
  const campo = u.perfil === 'FUNCIONARIO' || u.perfil === 'ENGENHEIRO'
  return (
    <div className="mx-auto max-w-3xl animate-fade-in">
      <PageHeader title="Meu perfil" description="Seus dados de acesso e preferências de notificação." />
      <Card>
        <div className="flex items-center gap-4 p-5">
          <Avatar nome={u.nome} size="lg" />
          <div>
            <p className="text-lg font-semibold text-zinc-900">{u.nome}</p>
            <div className="mt-1 flex items-center gap-2"><Badge tone="brand">{PERFIL_LABEL[u.perfil]}</Badge><span className="text-xs text-zinc-500">{empresaNome}</span></div>
          </div>
        </div>
        <p className="border-t border-zinc-100 px-5 py-3 text-[13px] text-zinc-600">{PERFIL_DESCRICAO[u.perfil]}</p>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Dados pessoais" icon={UserRound} />
        <form className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); toast.success('Dados salvos (simulação)', { description: 'Nesta versão nada é enviado ao servidor.' }) }}>
          <Field label="Nome" htmlFor="p-nome" className="sm:col-span-2" hint={MODO_DEMONSTRACAO ? undefined : 'Para corrigir nome ou e-mail, fale com o gestor da empresa.'}><Input id="p-nome" value={nome} onChange={(e) => setNome(e.target.value)} readOnly={!MODO_DEMONSTRACAO} disabled={!MODO_DEMONSTRACAO} /></Field>
          {!campo && (
            <Field label="E-mail" htmlFor="p-email">
              {MODO_DEMONSTRACAO ? (
                <Input id="p-email" type="email" defaultValue={`${u.nome.split(' ')[0].toLowerCase()}@valenorte.demo`} />
              ) : (
                <Input id="p-email" type="email" value={real?.email ?? ''} readOnly disabled />
              )}
            </Field>
          )}
          {MODO_DEMONSTRACAO && <Field label="Telefone" htmlFor="p-tel"><Input id="p-tel" inputMode="tel" defaultValue="(81) 9 0000-0000" /></Field>}
          {MODO_DEMONSTRACAO && <div className="flex justify-end sm:col-span-2"><Button type="submit" variant="primary">Salvar</Button></div>}
        </form>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Acesso e segurança" icon={ShieldCheck} />
        <div className="space-y-3 p-5">
          {campo ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 p-3.5">
              <span className="flex items-center gap-3 text-sm text-zinc-700"><KeyRound size={16} aria-hidden /> Você entra com o código de acesso fornecido pelo gestor.</span>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {MODO_DEMONSTRACAO ? (
                <Button variant="secondary" onClick={() => toast('Alteração de senha disponível na versão com conta real', { description: 'Na demonstração não há senha.' })}><KeyRound size={16} aria-hidden /> Alterar senha</Button>
              ) : (
                <>
                  <Button variant="secondary" onClick={() => router.push('/recuperar-senha')}><KeyRound size={16} aria-hidden /> Alterar senha</Button>
                  <Button variant="secondary" onClick={encerrarTodas}><ShieldCheck size={16} aria-hidden /> Encerrar todas as sessões</Button>
                </>
              )}
            </div>
          )}
          <p className="text-xs text-zinc-500">
            {MODO_DEMONSTRACAO
              ? 'Versão de demonstração: autenticação, sessão e permissões reais existem na versão com conta.'
              : 'Para trocar a senha, enviamos um link ao seu e-mail. Encerrar as sessões desconecta todos os aparelhos, inclusive este.'}
          </p>
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Notificações" icon={Bell} />
        <div className="divide-y divide-zinc-100 px-5 pb-2">
          {u.perfil === 'GESTOR' && <Interruptor id="n1" label="Medições aguardando aprovação" descricao="Resumo diário às 8h." padrao />}
          {(u.perfil === 'GESTOR' || u.perfil === 'FINANCEIRO') && <Interruptor id="n2" label="Pagamentos pendentes" descricao="Quando um fechamento gera pagamentos." padrao />}
          {u.perfil === 'ENGENHEIRO' && <Interruptor id="n3" label="Decisões sobre minhas medições" descricao="Aprovação ou rejeição pelo gestor." padrao />}
          {u.perfil === 'FUNCIONARIO' && <Interruptor id="n4" label="Pagamento registrado" descricao="Quando um pagamento seu for realizado." padrao />}
          {u.perfil === 'COMPRAS' && <Interruptor id="n5" label="Estoque baixo ou zerado" descricao="Alertas de materiais por obra." padrao />}
          <Interruptor id="n6" label="Novidades do produto" descricao="E-mail mensal." padrao={false} />
        </div>
      </Card>
    </div>
  )
}

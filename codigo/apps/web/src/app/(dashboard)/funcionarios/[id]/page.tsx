'use client'
import * as React from 'react'
import Link from 'next/link'
import * as D from '@radix-ui/react-dialog'
import { Building2, Clock3, Copy, Pencil, Phone, TrendingUp, Wallet, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Stat } from '@/components/ui/stat'
import { SheetContent } from '@/components/ui/dialog'
import { Avatar, DescList, Skeleton } from '@/components/ui/misc'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ColumnChart, RankingBars } from '@/components/charts/Charts'
import { FuncionarioForm, TIPO_PAGAMENTO_LABEL } from '@/components/domain/funcionarios'
import { MedicoesExplorer } from '@/components/domain/medicoes-lista'
import { PagamentosLista } from '@/components/domain/pagamentos'
import { ObraStatus } from '@/components/domain/status'
import { ErroCarregar } from '@/components/domain/shared'
import { useFuncionario } from '@/data/hooks'
import { brl, dataCurta, num, UNIDADE_LABEL, contagem } from '@/lib/format'
import { useAuthStore } from '@/store/auth'

import { MODO_DEMONSTRACAO } from '@/data'
import { EquipeReal } from '@/components/domain/EquipeReal'

export default function FuncionarioPage({ params }: { params: { id: string } }) {
  return MODO_DEMONSTRACAO ? <FuncionarioPageDemo params={params} /> : <EquipeReal id={params.id} />
}

function FuncionarioPageDemo({ params }: { params: { id: string } }) {
  const perfil = useAuthStore((s) => s.usuario?.perfil)
  const { data: f, isLoading, error } = useFuncionario(params.id)
  const [editar, setEditar] = React.useState(false)
  const verPagamentos = perfil === 'GESTOR' || perfil === 'FINANCEIRO'

  if (error) return <ErroCarregar erro={error} />
  if (isLoading || !f) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-96" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>
      </div>
    )
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: perfil === 'ENGENHEIRO' ? 'Equipe' : 'Funcionários', href: '/funcionarios' }, { label: f.nome }]}
        title={
          <span className="flex items-center gap-4">
            <Avatar nome={f.nome} size="lg" />
            <span>{f.nome}</span>
          </span>
        }
        meta={
          <>
            <Badge tone={f.ativo ? 'success' : 'neutral'}>{f.ativo ? 'Ativo' : 'Desligado'}</Badge>
            <span className="text-xs text-zinc-500">{f.funcao} · {TIPO_PAGAMENTO_LABEL[f.tipo_pagamento]} · desde {dataCurta(f.admissao)}</span>
          </>
        }
        actions={perfil === 'GESTOR' && <Button variant="secondary" onClick={() => setEditar(true)}><Pencil size={15} aria-hidden /> Editar cadastro</Button>}
      />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Produção acumulada" icon={TrendingUp} value={brl(f.producao_total)} hint="medições aprovadas, todas as obras" />
        <Stat label="Produção no mês" icon={CheckCircle2} value={brl(f.producao_mes)} hint={`${contagem(f.medicoes.filter((m) => m.status === 'ativa').length, 'medição aprovada', 'medições aprovadas')} no total`} />
        <Stat label="Aguardando aprovação" icon={Clock3} value={brl(f.pendente_aprovacao)} hint="ainda não entra no pagamento" />
        <Stat
          emphasis
          label="A receber"
          icon={Wallet}
          value={brl(f.pagamento_pendente + f.em_aberto)}
          footer={
            <dl className="space-y-1 text-xs">
              <div className="flex justify-between"><dt className="text-zinc-400">Fechado, a pagar</dt><dd className="num font-semibold text-white">{brl(f.pagamento_pendente)}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-400">Período em aberto</dt><dd className="num font-semibold text-white">{brl(f.em_aberto)}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-400">Já recebido</dt><dd className="num font-semibold text-white">{brl(f.recebido)}</dd></div>
            </dl>
          }
        />
      </section>

      <Tabs defaultValue="geral" className="mt-6">
        <TabsList>
          <TabsTrigger value="geral">Visão geral</TabsTrigger>
          <TabsTrigger value="medicoes">Medições ({f.medicoes.length})</TabsTrigger>
          {verPagamentos && <TabsTrigger value="pagamentos">Pagamentos ({f.pagamentos.length})</TabsTrigger>}
          <TabsTrigger value="dados">Dados profissionais</TabsTrigger>
        </TabsList>

        <TabsContent value="geral" className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader title="Produção por semana" description="Valor das medições aprovadas." />
            <div className="px-3 pb-4 pt-2 sm:px-5"><ColumnChart data={f.serie} x="rotulo" y="valor" nome="Produção" destacarUltimo altura={220} /></div>
          </Card>
          <Card>
            <CardHeader title="Por serviço" description="Acumulado aprovado." />
            <div className="p-5">
              <RankingBars data={f.por_servico.slice(0, 5).map((s) => ({ label: `${s.servico} (${num(Math.round(s.quantidade))} ${UNIDADE_LABEL[s.unidade]})`, valor: s.valor }))} />
            </div>
          </Card>
          <Card className="xl:col-span-3">
            <CardHeader title="Obras vinculadas" icon={Building2} />
            <ul className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {f.obras.map((o) => (
                <li key={o.id}>
                  <Link href={`/obras/${o.id}`} className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 p-3 transition-colors hover:border-zinc-300 hover:bg-zinc-50">
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-zinc-900">{o.nome}</span>
                      <span className="text-xs text-zinc-500">{o.codigo}</span>
                    </span>
                    <ObraStatus status={o.status} />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </TabsContent>

        <TabsContent value="medicoes">
          <MedicoesExplorer funcionarioId={f.id} />
        </TabsContent>

        {verPagamentos && (
          <TabsContent value="pagamentos">
            <PagamentosLista funcionarioId={f.id} />
          </TabsContent>
        )}

        <TabsContent value="dados" className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Informações profissionais" />
            <div className="p-5">
              <DescList
                itens={[
                  { label: 'Função', value: f.funcao },
                  { label: 'Forma de pagamento', value: TIPO_PAGAMENTO_LABEL[f.tipo_pagamento] },
                  { label: 'Admissão', value: dataCurta(f.admissao) },
                  { label: 'CPF', value: f.cpf_final },
                  { label: 'Telefone', value: <span className="inline-flex items-center gap-1.5"><Phone size={13} aria-hidden /> {f.telefone}</span> },
                  { label: 'Obras', value: f.obras.map((o) => o.nome).join(', ') },
                ]}
              />
            </div>
          </Card>
          {perfil === 'GESTOR' && (
            <Card>
              <CardHeader title="Acesso do funcionário" description="Código para ver a própria produção no celular." />
              <div className="p-5">
                <div className="flex items-center justify-between rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-4 py-3">
                  <span className="num font-display text-xl font-bold tracking-wider text-zinc-900">{f.token_acesso}</span>
                  <Button variant="ghost" size="icon-sm" aria-label="Copiar código" onClick={() => { navigator.clipboard?.writeText(f.token_acesso); toast.success('Código copiado') }}>
                    <Copy size={15} />
                  </Button>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-zinc-500">Com esse código, o funcionário vê apenas as próprias medições e pagamentos. Nunca vê dados de colegas ou da empresa.</p>
              </div>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <D.Root open={editar} onOpenChange={setEditar}>
        <SheetContent title="Editar cadastro" description={f.nome} className="max-w-xl">
          <div className="p-5">
            <FuncionarioForm funcionario={f} onSalvo={() => setEditar(false)} onCancelar={() => setEditar(false)} />
          </div>
        </SheetContent>
      </D.Root>
    </div>
  )
}

'use client'
import * as React from 'react'
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Boxes, ClipboardList, Construction, History, PackagePlus, Plus } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogBody, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Select } from '@/components/ui/form'
import { Progress, SearchInput } from '@/components/ui/misc'
import { Stat } from '@/components/ui/stat'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ErroCarregar } from '@/components/domain/shared'
import { useMateriais } from '@/data/hooks'
import { dataHora, num, relativo } from '@/lib/format'
import { useAuthStore } from '@/store/auth'

/**
 * PRÉVIA DA FASE 2. Estrutura visual de materiais e estoque com dados fictícios,
 * somente leitura. Nenhuma regra de negócio de estoque está implementada.
 */
export default function MateriaisPage() {
  const perfil = useAuthStore((s) => s.usuario?.perfil)
  const { data, isLoading, error } = useMateriais()
  const [aviso, setAviso] = React.useState<string | null>(null)
  const [busca, setBusca] = React.useState('')
  const [obra, setObra] = React.useState('')
  if (error) return <ErroCarregar erro={error} />
  const mats = (data?.materiais ?? []).filter((m) => (!obra || m.obra_id === obra) && `${m.nome} ${m.categoria}`.toLowerCase().includes(busca.toLowerCase()))
  const obras = Array.from(new Map((data?.materiais ?? []).map((m) => [m.obra_id, m.obra_nome])).entries())
  const zerados = (data?.materiais ?? []).filter((m) => m.estoque_atual === 0 && m.estoque_minimo > 0)
  const baixos = (data?.materiais ?? []).filter((m) => m.estoque_atual > 0 && m.estoque_atual <= m.estoque_minimo)
  const abrir = (acao: string) => setAviso(acao)

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Materiais e estoque"
        description="Catálogo, estoque por obra, entradas, saídas e solicitações de compra."
        meta={<Badge tone="brand"><Construction size={12} aria-hidden /> Prévia da Fase 2</Badge>}
        actions={
          <>
            {perfil !== 'COMPRAS' && <Button variant="secondary" onClick={() => abrir('Nova solicitação de material')}><ClipboardList size={16} aria-hidden /> Solicitar material</Button>}
            {perfil !== 'ENGENHEIRO' && <Button variant="primary" onClick={() => abrir('Registrar entrada de material')}><PackagePlus size={16} aria-hidden /> Registrar entrada</Button>}
          </>
        }
      />
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-dashed border-brand-300 bg-brand-50/50 p-4 text-[13px] leading-snug text-zinc-800">
        <Construction size={18} className="mt-0.5 shrink-0 text-brand-700" aria-hidden />
        <p><strong>Módulo em preparação.</strong> Esta tela mostra a estrutura prevista para a Fase 2 com dados ilustrativos. As regras de estoque, alertas (RN-020) e movimentações auditáveis (RN-021) ainda não estão implementadas e dependem de aprovação do escopo.</p>
      </div>

      <section className="stagger mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Materiais cadastrados" icon={Boxes} loading={isLoading} value={data?.materiais.length} hint={`em ${obras.length} obras`} />
        <Stat label="Abaixo do mínimo" icon={AlertTriangle} loading={isLoading} value={baixos.length} hint="estoque igual ou menor que o mínimo" />
        <Stat label="Zerados" loading={isLoading} value={zerados.length} hint={zerados[0]?.nome ?? 'nenhum'} />
        <Stat emphasis label="Solicitações abertas" icon={ClipboardList} loading={isLoading} value={(data?.solicitacoes ?? []).filter((s) => s.status !== 'atendida').length} hint={`${(data?.solicitacoes ?? []).filter((s) => s.urgencia === 'alta' && s.status !== 'atendida').length} com urgência alta`} />
      </section>

      <Tabs defaultValue="estoque">
        <TabsList>
          <TabsTrigger value="estoque">Estoque</TabsTrigger>
          <TabsTrigger value="solicitacoes">Solicitações</TabsTrigger>
          <TabsTrigger value="entradas">Entradas</TabsTrigger>
          <TabsTrigger value="saidas">Saídas</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>

        <TabsContent value="estoque">
          <Card>
            <div className="flex flex-col gap-3 border-b border-zinc-100 p-4 sm:flex-row">
              <SearchInput value={busca} onChange={setBusca} placeholder="Buscar material" label="Buscar material" className="sm:w-72" />
              <Select value={obra} onChange={(e) => setObra(e.target.value)} aria-label="Obra" className="h-9 sm:w-64">
                <option value="">Todas as obras</option>
                {obras.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
              </Select>
            </div>
            <DataTable rows={isLoading ? undefined : mats} loading={isLoading} rowKey={(m) => m.id} onRowClick={() => abrir('Detalhe do material')} columns={[
              { key: 'n', header: 'Material', cell: (m) => <div><p className="font-medium text-zinc-900">{m.nome}</p><p className="text-xs text-zinc-500">{m.categoria}</p></div> },
              { key: 'o', header: 'Obra', cell: (m) => m.obra_nome },
              { key: 'e', header: 'Estoque', className: 'w-[200px]', cell: (m) => {
                const nivel = m.estoque_minimo ? Math.min(100, (m.estoque_atual / (m.estoque_minimo * 2)) * 100) : 100
                const tone = m.estoque_atual === 0 ? 'danger' : m.estoque_atual <= m.estoque_minimo ? 'warning' : 'success'
                return <div><p className="num mb-1 text-xs"><strong className="text-zinc-900">{num(m.estoque_atual)} {m.unidade}</strong> <span className="text-zinc-500">· mín. {num(m.estoque_minimo)}</span></p><Progress value={nivel} tone={tone} label={`Estoque de ${m.nome}`} /></div>
              } },
              { key: 's', header: 'Situação', cell: (m) => (m.estoque_atual === 0 && m.estoque_minimo > 0 ? <Badge tone="danger">Zerado</Badge> : m.estoque_atual <= m.estoque_minimo && m.estoque_minimo > 0 ? <Badge tone="warning">Baixo</Badge> : <Badge tone="success">Normal</Badge>) },
            ]} />
          </Card>
        </TabsContent>

        <TabsContent value="solicitacoes">
          <Card>
            <DataTable rows={data?.solicitacoes} loading={isLoading} rowKey={(s) => s.id} onRowClick={() => abrir('Detalhe da solicitação')} columns={[
              { key: 'c', header: 'Solicitação', cell: (s) => <div><p className="num font-medium text-zinc-900">{s.codigo}</p><p className="text-xs text-zinc-500">{relativo(s.data)}</p></div> },
              { key: 'm', header: 'Material', cell: (s) => <div><p className="text-zinc-900">{s.material}</p><p className="text-xs text-zinc-500">{s.obra_nome}</p></div> },
              { key: 'q', header: 'Quantidade', align: 'right', cell: (s) => <span className="num">{num(s.quantidade)} {s.unidade}</span> },
              { key: 'p', header: 'Solicitante', hideOnMobile: true, cell: (s) => s.solicitante },
              { key: 'u', header: 'Urgência', cell: (s) => <Badge tone={s.urgencia === 'alta' ? 'danger' : 'neutral'}>{s.urgencia === 'alta' ? 'Alta' : 'Normal'}</Badge> },
              { key: 's', header: 'Status', cell: (s) => <Badge tone={s.status === 'atendida' ? 'success' : s.status === 'em_cotacao' ? 'info' : 'warning'}>{s.status === 'atendida' ? 'Atendida' : s.status === 'em_cotacao' ? 'Em cotação' : 'Aberta'}</Badge> },
            ]} />
          </Card>
        </TabsContent>

        {(['entradas', 'saidas', 'historico'] as const).map((aba) => (
          <TabsContent key={aba} value={aba}>
            <Card>
              <DataTable
                rows={(data?.movimentacoes ?? []).filter((m) => aba === 'historico' || (aba === 'entradas' ? m.tipo === 'entrada' : m.tipo === 'saida'))}
                loading={isLoading}
                rowKey={(m) => m.id}
                empty={{ title: 'Nenhuma movimentação', icon: History }}
                columns={[
                  { key: 't', header: 'Tipo', cell: (m) => (m.tipo === 'entrada' ? <Badge tone="success"><ArrowDownLeft size={12} aria-hidden /> Entrada</Badge> : <Badge tone="neutral"><ArrowUpRight size={12} aria-hidden /> Saída</Badge>) },
                  { key: 'm', header: 'Material', cell: (m) => <div><p className="text-zinc-900">{m.material}</p><p className="text-xs text-zinc-500">{m.obra_nome}</p></div> },
                  { key: 'q', header: 'Quantidade', align: 'right', cell: (m) => <span className="num">{num(m.quantidade)} {m.unidade}</span> },
                  { key: 'r', header: 'Responsável', cell: (m) => <div><p>{m.responsavel}</p>{m.documento && <p className="text-xs text-zinc-500">{m.documento}</p>}</div> },
                  { key: 'd', header: 'Data', cell: (m) => <span className="whitespace-nowrap text-[13px]">{dataHora(m.data)}</span> },
                ]}
              />
            </Card>
          </TabsContent>
        ))}
      </Tabs>

      <Dialog open={!!aviso} onOpenChange={(v) => !v && setAviso(null)}>
        <DialogContent title={aviso ?? ''} description="Funcionalidade prevista para a Fase 2." icon={Construction} tone="brand" size="sm">
          <DialogBody>
            <p className="text-sm leading-relaxed text-zinc-700">O módulo de materiais está em preparação. O fluxo de entradas, saídas, alertas de estoque e solicitações de compra será construído depois que o escopo da Fase 2 for aprovado.</p>
          </DialogBody>
          <DialogFooter>
            <Button variant="dark" onClick={() => setAviso(null)}><Plus size={15} className="rotate-45" aria-hidden /> Entendi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

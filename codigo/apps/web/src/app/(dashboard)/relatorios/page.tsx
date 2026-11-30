'use client'
import * as React from 'react'
import Link from 'next/link'
import { Download, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/form'
import { Segmented, Skeleton } from '@/components/ui/misc'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { RelatorioConteudo } from '@/components/domain/relatorio-conteudo'
import { intervaloDoPreset, TIPOS_RELATORIO, useRelatorioFiltros, type Preset, type TipoRelatorio } from '@/components/domain/relatorios'
import { ErroCarregar } from '@/components/domain/shared'
import { useFuncionarios, useObras } from '@/data/hooks'
import { brl, contagem } from '@/lib/format'

export default function RelatoriosPage() {
  const { f, setF, data: d, isLoading, error } = useRelatorioFiltros()
  const { data: obras } = useObras()
  const { data: funcs } = useFuncionarios()
  const [tipo, setTipo] = React.useState<TipoRelatorio>('producao')
  const [preset, setPreset] = React.useState<Preset | 'custom'>('mes')
  const qs = new URLSearchParams({ tipo, inicio: f.inicio, fim: f.fim, ...(f.obra_id ? { obra: f.obra_id } : {}), ...(f.funcionario_id ? { func: f.funcionario_id } : {}) }).toString()

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Relatórios"
        description="Produção, custos e pagamentos por obra, funcionário e período. Somente medições aprovadas."
        actions={
          <>
            <Button variant="secondary" onClick={() => toast('Exportação em planilha disponível na Entrega 2', { description: 'Nesta versão nenhum arquivo é gerado.' })}><Download size={16} aria-hidden /> Exportar</Button>
            <Button asChild variant="primary"><Link href={`/relatorios/imprimir?${qs}`}><Printer size={16} aria-hidden /> Visualizar impressão</Link></Button>
          </>
        }
      />

      <div className="mb-6 space-y-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-card">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <Segmented
            label="Período"
            value={preset}
            onChange={(p) => { setPreset(p); if (p !== 'custom') setF({ ...f, ...intervaloDoPreset(p) }) }}
            className="overflow-x-auto"
            options={[{ value: 'mes', label: 'Este mês' }, { value: 'mes_anterior', label: 'Mês anterior' }, { value: '30', label: '30 dias' }, { value: '90', label: '90 dias' }, { value: 'custom', label: 'Personalizado' }]}
          />
          {preset === 'custom' && (
            <div className="flex items-center gap-2">
              <Input type="date" aria-label="Data inicial" value={f.inicio} max={f.fim} onChange={(e) => setF({ ...f, inicio: e.target.value })} className="h-9 w-auto" />
              <span className="text-sm text-zinc-500">até</span>
              <Input type="date" aria-label="Data final" value={f.fim} min={f.inicio} onChange={(e) => setF({ ...f, fim: e.target.value })} className="h-9 w-auto" />
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Select value={f.obra_id} onChange={(e) => setF({ ...f, obra_id: e.target.value })} aria-label="Obra" className="h-9">
            <option value="">Todas as obras</option>
            {(obras ?? []).map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
          </Select>
          <Select value={f.funcionario_id} onChange={(e) => setF({ ...f, funcionario_id: e.target.value })} aria-label="Funcionário" className="h-9">
            <option value="">Todos os funcionários</option>
            {(funcs ?? []).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </Select>
          {d && (
            <p className="num flex items-center text-[13px] text-zinc-600 sm:col-span-2 xl:justify-end">
              {d.rotulo} · {contagem(d.totais.medicoes, 'medição', 'medições')} · <strong className="ml-1 text-zinc-900">{brl(d.totais.custo)}</strong>
            </p>
          )}
        </div>
      </div>

      {error ? (
        <ErroCarregar erro={error} />
      ) : (
        <Tabs value={tipo} onValueChange={(v) => setTipo(v as TipoRelatorio)}>
          <TabsList>
            {TIPOS_RELATORIO.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
          </TabsList>
          {TIPOS_RELATORIO.map((t) => (
            <TabsContent key={t.value} value={t.value}>
              <p className="mb-4 text-[13px] text-zinc-600">{t.descricao}</p>
              {isLoading || !d ? <Skeleton className="h-96 w-full rounded-xl" /> : <RelatorioConteudo tipo={t.value} d={d} />}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  )
}

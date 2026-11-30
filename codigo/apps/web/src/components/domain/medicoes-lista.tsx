'use client'
import * as React from 'react'
import { Download, Ruler } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { Select } from '@/components/ui/form'
import { SearchInput, Segmented } from '@/components/ui/misc'
import { useMedicoes } from '@/data/hooks'
import type { MedicaoView } from '@/data'
import type { StatusMedicao } from '@/data/types'
import { addDays, hojeISO } from '@/lib/dates'
import { brl } from '@/lib/format'
import { colunasMedicao } from './medicoes'
import { ErroCarregar } from './shared'

type FiltroStatus = 'todas' | StatusMedicao

/** Lista de medições com filtros (busca, status, obra, funcionário, período). */
export function MedicoesExplorer({ obraId, funcionarioId, hrefMedicao = (m) => `/medicoes/${m.id}`, valores = true }: { obraId?: string; funcionarioId?: string; hrefMedicao?: ((m: MedicaoView) => string) | null; valores?: boolean }) {
  const { data, isLoading, error } = useMedicoes({ obra_id: obraId, funcionario_id: funcionarioId })
  const [busca, setBusca] = React.useState('')
  const [status, setStatus] = React.useState<FiltroStatus>('todas')
  const [obra, setObra] = React.useState('')
  const [func, setFunc] = React.useState('')
  const [periodo, setPeriodo] = React.useState('30')

  if (error) return <ErroCarregar erro={error} />

  const lista = data ?? []
  const desde = periodo === 'todos' ? '' : addDays(hojeISO(), -Number(periodo) + 1)
  const obras = Array.from(new Map(lista.map((m) => [m.obra_id, m.obra_nome])).entries())
  const funcs = Array.from(new Map(lista.map((m) => [m.funcionario_id, m.funcionario_nome])).entries()).sort((a, b) => a[1].localeCompare(b[1]))
  const t = busca.trim().toLowerCase().replace('#', '')
  const filtrada = lista.filter(
    (m) =>
      (status === 'todas' || m.status === status) &&
      (!obra || m.obra_id === obra) &&
      (!func || m.funcionario_id === func) &&
      (!desde || m.data >= desde) &&
      (!t || `${m.numero} ${m.funcionario_nome} ${m.servico_nome} ${m.obra_nome}`.toLowerCase().includes(t)),
  )
  const total = filtrada.filter((m) => m.status === 'ativa').reduce((a, m) => a + m.valor_calculado, 0)
  const conta = (s: FiltroStatus) => lista.filter((m) => (s === 'todas' || m.status === s) && (!desde || m.data >= desde)).length

  return (
    <Card>
      <div className="space-y-3 border-b border-zinc-100 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchInput value={busca} onChange={setBusca} placeholder="Nº, funcionário, serviço ou obra" label="Buscar medições" className="lg:w-72" />
          <Segmented
            label="Status"
            value={status}
            onChange={setStatus}
            className="overflow-x-auto"
            options={[
              { value: 'todas', label: `Todas ${conta('todas')}` },
              { value: 'ativa', label: `Aprovadas ${conta('ativa')}` },
              { value: 'pendente_aprovacao', label: `Pendentes ${conta('pendente_aprovacao')}` },
              { value: 'corrigida', label: `Corrigidas ${conta('corrigida')}` },
              { value: 'cancelada', label: `Canceladas ${conta('cancelada')}` },
            ]}
          />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {!obraId && (
            <Select value={obra} onChange={(e) => setObra(e.target.value)} aria-label="Filtrar por obra" className="h-9">
              <option value="">Todas as obras</option>
              {obras.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
            </Select>
          )}
          {!funcionarioId && (
            <Select value={func} onChange={(e) => setFunc(e.target.value)} aria-label="Filtrar por funcionário" className="h-9">
              <option value="">Todos os funcionários</option>
              {funcs.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
            </Select>
          )}
          <Select value={periodo} onChange={(e) => setPeriodo(e.target.value)} aria-label="Período" className="h-9">
            <option value="7">Últimos 7 dias</option>
            <option value="15">Últimos 15 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
            <option value="todos">Todo o período</option>
          </Select>
          <div className="flex items-center justify-between gap-3 sm:col-span-2 lg:col-span-1 lg:justify-end">
            {valores && <p className="num text-[13px] text-zinc-600">Aprovado no filtro: <strong className="text-zinc-900">{brl(total)}</strong></p>}
            <Button variant="ghost" size="icon-sm" aria-label="Exportar CSV" onClick={() => toast('Exportação disponível na Entrega 2', { description: 'Nesta versão demonstrativa nenhum arquivo é gerado.' })}>
              <Download size={16} />
            </Button>
          </div>
        </div>
      </div>
      <DataTable
        rows={isLoading ? undefined : filtrada}
        loading={isLoading}
        rowKey={(m) => m.id}
        href={hrefMedicao ?? undefined}
        columns={colunasMedicao({ obra: !obraId, funcionario: !funcionarioId, valores })}
        rowClassName={(m) => (m.status === 'corrigida' || m.status === 'cancelada' ? 'bg-zinc-50/60' : undefined)}
        rotulo="medições"
        porPagina={15}
        empty={{ title: 'Nenhuma medição encontrada', description: 'Ajuste os filtros ou o período.', icon: Ruler }}
      />
    </Card>
  )
}

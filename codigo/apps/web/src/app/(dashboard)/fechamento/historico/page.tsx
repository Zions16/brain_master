'use client'
import Link from 'next/link'
import { ListChecks, Plus } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { ErroCarregar } from '@/components/domain/shared'
import { useFechamentos } from '@/data/hooks'
import { brl, dataHora, rotuloCurtoPeriodo } from '@/lib/format'

const PER = { semanal: 'Semanal', quinzenal: 'Quinzenal', mensal: 'Mensal' }

export default function HistoricoFechamentosPage() {
  const { data, isLoading, error } = useFechamentos()
  if (error) return <ErroCarregar erro={error} />
  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Histórico de fechamentos"
        description="Cada fechamento registra o período, as obras, quem fechou e os pagamentos gerados."
        breadcrumbs={[{ label: 'Fechamento', href: '/fechamento' }, { label: 'Histórico' }]}
        actions={<Button asChild variant="primary"><Link href="/fechamento"><Plus size={16} aria-hidden /> Novo fechamento</Link></Button>}
      />
      <Card>
        <DataTable
          rows={data}
          loading={isLoading}
          rowKey={(f) => f.id}
          href={(f) => `/fechamento/${f.id}`}
          rotulo="fechamentos"
          empty={{ title: 'Nenhum fechamento ainda', icon: ListChecks }}
          columns={[
            { key: 'cod', header: 'Fechamento', cell: (f) => <div><p className="num font-semibold text-zinc-900">{f.codigo}</p><p className="text-xs text-zinc-500">{PER[f.periodicidade]}</p></div> },
            { key: 'per', header: 'Período', cell: (f) => <span className="num whitespace-nowrap">{rotuloCurtoPeriodo(f.periodo_inicio, f.periodo_fim)}</span> },
            { key: 'obras', header: 'Obras', cell: (f) => <span className="line-clamp-2 max-w-[260px] text-[13px]">{f.obras.join(', ')}</span> },
            { key: 'func', header: 'Funcionários', align: 'right', hideOnMobile: true, cell: (f) => <span className="num">{f.total_funcionarios}</span> },
            { key: 'valor', header: 'Total', align: 'right', cell: (f) => <span className="num font-semibold text-zinc-900">{brl(f.valor_total)}</span> },
            { key: 'st', header: 'Pagamentos', cell: (f) => (f.pendentes > 0 ? <Badge tone="warning">{f.pendentes} pendentes</Badge> : <Badge tone="success">Todos pagos</Badge>) },
            { key: 'quem', header: 'Fechado por', hideOnMobile: true, cell: (f) => <div><p className="text-[13px]">{f.fechado_por_nome}</p><p className="text-xs text-zinc-500">{dataHora(f.fechado_em)}</p></div> },
          ]}
        />
      </Card>
    </div>
  )
}

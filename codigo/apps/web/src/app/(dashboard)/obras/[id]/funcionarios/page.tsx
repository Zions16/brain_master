'use client'
import { HardHat, Users } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/misc'
import { useObra, useObraPainel } from '@/data/hooks'
import { brl, dataCurta } from '@/lib/format'

export default function ObraEquipePage({ params }: { params: { id: string } }) {
  const { data: o } = useObra(params.id)
  const { data: p, isLoading } = useObraPainel(params.id)
  return (
    <div className="space-y-6">
      <Card className="flex items-center gap-4 p-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><HardHat size={18} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-zinc-500">Engenheiro responsável</p>
          <p className="text-sm font-semibold text-zinc-900">{o?.engenheiro_nome ?? '...'}</p>
        </div>
        <p className="hidden max-w-sm text-xs leading-snug text-zinc-500 sm:block">Registra medições desta obra. As medições dele entram como pendentes até a aprovação do gestor.</p>
      </Card>
      <Card>
        <CardHeader title="Funcionários vinculados" description="Produção aprovada nesta obra e valor ainda não fechado para pagamento." icon={Users} />
        <div className="mt-4">
          <DataTable
            rows={p?.equipe}
            loading={isLoading}
            rowKey={(f) => f.id}
            href={(f) => `/funcionarios/${f.id}`}
            empty={{ title: 'Nenhum funcionário vinculado', icon: Users }}
            columns={[
              { key: 'nome', header: 'Funcionário', cell: (f) => <div className="flex items-center gap-3"><Avatar nome={f.nome} size="sm" /><div><p className="font-medium text-zinc-900">{f.nome}</p><p className="text-xs text-zinc-500">{f.funcao}</p></div></div> },
              { key: 'st', header: 'Situação', cell: (f) => <Badge tone={f.ativo ? 'success' : 'neutral'}>{f.ativo ? 'Ativo' : 'Desligado'}</Badge> },
              { key: 'ult', header: 'Última medição', cell: (f) => (f.ultima ? dataCurta(f.ultima) : 'Sem medições') },
              { key: 'med', header: 'Medições', align: 'right', cell: (f) => <span className="num">{f.medicoes}</span> },
              { key: 'prod', header: 'Produzido', align: 'right', cell: (f) => <span className="num">{brl(f.total_produzido)}</span> },
              { key: 'ab', header: 'A fechar', align: 'right', cell: (f) => <span className="num font-semibold text-zinc-900">{brl(f.em_aberto)}</span> },
            ]}
          />
        </div>
      </Card>
    </div>
  )
}

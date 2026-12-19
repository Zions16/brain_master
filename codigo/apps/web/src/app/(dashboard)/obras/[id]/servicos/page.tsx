'use client'
import * as React from 'react'
import { Plus, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/misc'
import { NovoServicoDialog } from '@/components/domain/servicos'
import { useObraPainel } from '@/data/hooks'
import { brl, num, UNIDADE_LABEL } from '@/lib/format'
import { useAuthStore } from '@/store/auth'

import { MODO_DEMONSTRACAO } from '@/data'
import { CatalogoApi } from '@/components/domain/CatalogoApi'
export default function ObraServicosPage({ params }: { params: { id: string } }) {
 const u=useAuthStore(s=>s.usuario)
 return MODO_DEMONSTRACAO ? <Demo params={params}/> : <CatalogoApi key={u?.empresa_id+':'+u?.id+':'+u?.perfil+params.id} fixa={params.id}/>
}
function Demo({ params }: { params: { id: string } }) {
  const perfil = useAuthStore((s) => s.usuario?.perfil)
  const { data: p, isLoading } = useObraPainel(params.id)
  const [novo, setNovo] = React.useState(false)
  return (
    <Card>
      <CardHeader
        title="Serviços da obra"
        description="Preço pago por unidade, execução aprovada e valor produzido."
        icon={Wrench}
        action={perfil === 'GESTOR' && <Button variant="primary" size="sm" onClick={() => setNovo(true)}><Plus size={15} aria-hidden /> Novo serviço</Button>}
      />
      <div className="mt-4">
        <DataTable
          rows={p?.servicos}
          loading={isLoading}
          rowKey={(s) => s.id}
          href={(s) => `/servicos/${s.id}`}
          empty={{ title: 'Nenhum serviço cadastrado', description: 'Cadastre os serviços para registrar medições nesta obra.', icon: Wrench }}
          columns={[
            { key: 'nome', header: 'Serviço', cell: (s) => <div><p className="font-medium text-zinc-900">{s.nome}</p><p className="text-xs text-zinc-500">{s.categoria}</p></div> },
            { key: 'preco', header: 'Preço / unidade', align: 'right', cell: (s) => <span className="num">{brl(s.valor_pagamento)} / {UNIDADE_LABEL[s.unidade_medida]}</span> },
            {
              key: 'exec',
              header: 'Execução',
              className: 'w-[220px]',
              cell: (s) => (
                <div>
                  <p className="num mb-1 text-xs text-zinc-600">{num(s.executado)} de {num(s.quantidade_prevista)} {UNIDADE_LABEL[s.unidade_medida]} ({s.percentual}%)</p>
                  <Progress value={s.percentual} tone="dark" label={`Execução de ${s.nome}`} />
                </div>
              ),
            },
            { key: 'valor', header: 'Produzido', align: 'right', cell: (s) => <span className="num font-semibold text-zinc-900">{brl(s.valor_produzido)}</span> },
            { key: 'st', header: 'Status', cell: (s) => <Badge tone={s.ativo ? 'success' : 'neutral'}>{s.ativo ? 'Ativo' : 'Inativo'}</Badge> },
          ]}
        />
      </div>
      <NovoServicoDialog open={novo} onOpenChange={setNovo} obraFixa={params.id} />
    </Card>
  )
}

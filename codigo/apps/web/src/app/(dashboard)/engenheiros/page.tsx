'use client'
import * as React from 'react'
import { Copy, KeyRound, MoreHorizontal, Plus, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogBody, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field, Input, Select } from '@/components/ui/form'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { Avatar } from '@/components/ui/misc'
import { ErroCarregar } from '@/components/domain/shared'
import { useObras, useRepoMutation, useUsuarios } from '@/data/hooks'
import type { UsuarioSistema } from '@/data/types'
import { PERFIL_DESCRICAO, PERFIL_LABEL } from '@/lib/perfis'
import { relativo } from '@/lib/format'

const TONE = { GESTOR: 'dark', ENGENHEIRO: 'brand', FINANCEIRO: 'info', COMPRAS: 'violet' } as const

import { MODO_DEMONSTRACAO } from '@/data'
import { AcessosApi } from '@/components/domain/AcessosApi'
import { useAuthStore } from '@/store/auth'

export default function UsuariosPage() {
  const u = useAuthStore(s => s.usuario)
  return MODO_DEMONSTRACAO ? <UsuariosDemo /> : <AcessosApi key={u?.empresa_id + ':' + u?.id} />
}

function UsuariosDemo() {
  const { data, isLoading, error } = useUsuarios()
  const { data: obras } = useObras()
  const [novo, setNovo] = React.useState(false)
  const [f, setF] = React.useState({ nome: '', email: '', perfil: 'ENGENHEIRO' as UsuarioSistema['perfil'] })
  const [tentou, setTentou] = React.useState(false)
  const criar = useRepoMutation('criarUsuario', { sucesso: (u) => (u.token_acesso ? `Acesso criado. Código ${u.token_acesso}` : `Convite enviado para ${u.email} (simulado)`), onSuccess: () => setNovo(false) })
  const regenerar = useRepoMutation('regenerarToken', { sucesso: (u) => `Novo código gerado: ${u.token_acesso}. O anterior deixa de funcionar.` })
  if (error) return <ErroCarregar erro={error} />
  const erros = { nome: f.nome.trim().split(/\s+/).length < 2 ? 'Informe nome e sobrenome.' : '', email: !/^\S+@\S+\.\S+$/.test(f.email) ? 'Informe um e-mail válido.' : '' }

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Usuários e acessos"
        description="Quem acessa a plataforma e com qual perfil. Funcionários de campo acessam pelo código, na página de cada um."
        actions={<Button variant="primary" onClick={() => { setF({ nome: '', email: '', perfil: 'ENGENHEIRO' }); setTentou(false); setNovo(true) }}><UserPlus size={16} aria-hidden /> Novo usuário</Button>}
      />
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(['GESTOR', 'ENGENHEIRO', 'FINANCEIRO', 'COMPRAS'] as const).map((p) => (
          <div key={p} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-card">
            <div className="flex items-center justify-between"><Badge tone={TONE[p]}>{PERFIL_LABEL[p]}</Badge><span className="num text-sm font-semibold text-zinc-900">{(data ?? []).filter((u) => u.perfil === p).length}</span></div>
            <p className="mt-2 text-xs leading-snug text-zinc-600">{PERFIL_DESCRICAO[p]}</p>
          </div>
        ))}
      </div>
      <Card>
        <DataTable
          rows={data}
          loading={isLoading}
          rowKey={(u) => u.id}
          columns={[
            { key: 'n', header: 'Usuário', cell: (u) => <div className="flex items-center gap-3"><Avatar nome={u.nome} size="sm" /><div><p className="font-medium text-zinc-900">{u.nome}</p><p className="text-xs text-zinc-500">{u.email}</p></div></div> },
            { key: 'p', header: 'Perfil', cell: (u) => <Badge tone={TONE[u.perfil]}>{PERFIL_LABEL[u.perfil]}</Badge> },
            { key: 'o', header: 'Obras', cell: (u) => (u.perfil === 'ENGENHEIRO' ? <span className="text-[13px]">{(obras ?? []).filter((o) => o.engenheiros_ids.includes(u.id)).map((o) => o.nome).join(', ') || 'Nenhuma'}</span> : <span className="text-[13px] text-zinc-500">Todas</span>) },
            { key: 't', header: 'Código de acesso', cell: (u) => (u.token_acesso ? <span className="num inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-2 py-1 text-xs font-semibold tracking-wide text-zinc-800"><KeyRound size={12} aria-hidden /> {u.token_acesso}</span> : <span className="text-xs text-zinc-500">E-mail e senha</span>) },
            { key: 'a', header: 'Último acesso', hideOnMobile: true, cell: (u) => <span className="text-[13px]">{u.ultimo_acesso ? relativo(u.ultimo_acesso) : 'Nunca'}</span> },
            {
              key: 'x', header: <span className="sr-only">Ações</span>, align: 'right', cell: (u) => u.perfil === 'GESTOR' ? <ShieldCheck size={16} className="ml-auto text-zinc-400" aria-label="Proprietário" /> : (
                <Menu>
                  <MenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Ações para ${u.nome}`}><MoreHorizontal size={16} /></Button></MenuTrigger>
                  <MenuContent>
                    {u.token_acesso && <MenuItem onSelect={() => { navigator.clipboard?.writeText(u.token_acesso!); toast.success('Código copiado') }}><Copy size={16} /> Copiar código</MenuItem>}
                    {u.token_acesso && <MenuItem onSelect={() => regenerar.mutate([u.id])}><RefreshCw size={16} /> Gerar novo código</MenuItem>}
                    {!u.token_acesso && <MenuItem onSelect={() => toast('Convite reenviado (simulação)')}><Plus size={16} /> Reenviar convite</MenuItem>}
                  </MenuContent>
                </Menu>
              ),
            },
          ]}
        />
      </Card>

      <Dialog open={novo} onOpenChange={setNovo}>
        <DialogContent title="Novo usuário" description="Engenheiros entram com código. Financeiro e Compras recebem convite por e-mail." icon={UserPlus} tone="brand">
          <form noValidate onSubmit={(e) => { e.preventDefault(); setTentou(true); if (erros.nome || erros.email) return; criar.mutate([f]) }}>
            <DialogBody>
              <Field label="Nome completo" htmlFor="u-nome" required error={tentou ? erros.nome || undefined : undefined}><Input id="u-nome" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
              <Field label="E-mail" htmlFor="u-email" required error={tentou ? erros.email || undefined : undefined}><Input id="u-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
              <Field label="Perfil" htmlFor="u-perfil" hint={PERFIL_DESCRICAO[f.perfil]}>
                <Select id="u-perfil" value={f.perfil} onChange={(e) => setF({ ...f, perfil: e.target.value as UsuarioSistema['perfil'] })}>
                  <option value="ENGENHEIRO">Engenheiro</option>
                  <option value="FINANCEIRO">Financeiro</option>
                  <option value="COMPRAS">Compras</option>
                </Select>
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setNovo(false)}>Cancelar</Button>
              <Button type="submit" variant="primary" loading={criar.isPending}>Criar acesso</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

'use client'
import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/form'
import { useObras, useRepoMutation } from '@/data/hooks'
import type { Funcionario, TipoPagamento } from '@/data/types'
import { cn } from '@/lib/utils'

export const FUNCOES = ['Pedreiro', 'Servente', 'Armador', 'Carpinteiro', 'Eletricista', 'Encanador', 'Pintor', 'Pintora', 'Gesseiro', 'Azulejista', 'Mestre de obras']
export const TIPO_PAGAMENTO_LABEL: Record<TipoPagamento, string> = { POR_PRODUCAO: 'Por produção', DIARIA: 'Diária', HORA: 'Por hora', MISTO: 'Misto' }

export function FuncionarioForm({ funcionario, onSalvo, onCancelar }: { funcionario?: Pick<Funcionario, 'id' | 'nome' | 'funcao' | 'telefone' | 'obra_ids' | 'tipo_pagamento' | 'ativo'>; onSalvo?: (f: Funcionario) => void; onCancelar?: () => void }) {
  const { data: obras } = useObras()
  const [f, setF] = React.useState({
    nome: funcionario?.nome ?? '',
    funcao: funcionario?.funcao ?? FUNCOES[0],
    telefone: funcionario?.telefone ?? '',
    obra_ids: funcionario?.obra_ids ?? ([] as string[]),
    tipo_pagamento: funcionario?.tipo_pagamento ?? ('POR_PRODUCAO' as TipoPagamento),
    ativo: funcionario?.ativo ?? true,
  })
  const [tentou, setTentou] = React.useState(false)
  const salvar = useRepoMutation('salvarFuncionario', { sucesso: funcionario ? 'Cadastro atualizado' : 'Funcionário cadastrado', onSuccess: onSalvo })
  const erros = {
    nome: f.nome.trim().split(/\s+/).length < 2 ? 'Informe nome e sobrenome.' : '',
    obras: f.obra_ids.length === 0 ? 'Vincule a pelo menos uma obra.' : '',
  }
  const toggle = (id: string) => setF({ ...f, obra_ids: f.obra_ids.includes(id) ? f.obra_ids.filter((x) => x !== id) : [...f.obra_ids, id] })
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        setTentou(true)
        if (erros.nome || erros.obras) return
        salvar.mutate([{ id: funcionario?.id, ...f }])
      }}
      className="space-y-5"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nome completo" htmlFor="f-nome" required error={tentou ? erros.nome || undefined : undefined} className="sm:col-span-2">
          <Input id="f-nome" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} aria-invalid={tentou && !!erros.nome} />
        </Field>
        <Field label="Função" htmlFor="f-funcao">
          <Select id="f-funcao" value={f.funcao} onChange={(e) => setF({ ...f, funcao: e.target.value })}>
            {FUNCOES.map((x) => <option key={x}>{x}</option>)}
          </Select>
        </Field>
        <Field label="Telefone (WhatsApp)" htmlFor="f-tel" hint="Usado para enviar o código de acesso.">
          <Input id="f-tel" inputMode="tel" value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} placeholder="(81) 9 0000-0000" />
        </Field>
        <Field label="Forma de pagamento" htmlFor="f-tipo" hint="A medição calcula o valor por produção.">
          <Select id="f-tipo" value={f.tipo_pagamento} onChange={(e) => setF({ ...f, tipo_pagamento: e.target.value as TipoPagamento })}>
            {Object.entries(TIPO_PAGAMENTO_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        {funcionario && (
          <Field label="Situação" htmlFor="f-ativo" hint="Desligados não aparecem para novas medições.">
            <Select id="f-ativo" value={f.ativo ? '1' : '0'} onChange={(e) => setF({ ...f, ativo: e.target.value === '1' })}>
              <option value="1">Ativo</option>
              <option value="0">Desligado</option>
            </Select>
          </Field>
        )}
      </div>
      <fieldset className="min-w-0">
        <legend className="text-[13px] font-semibold text-zinc-800">Obras vinculadas <span className="text-brand-700" aria-hidden>*</span></legend>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(obras ?? []).filter((o) => o.status !== 'encerrada' || f.obra_ids.includes(o.id)).map((o) => {
            const on = f.obra_ids.includes(o.id)
            return (
              <label key={o.id} className={cn('flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors', on ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200 hover:border-zinc-300')}>
                <input type="checkbox" checked={on} onChange={() => toggle(o.id)} className="h-4 w-4 accent-zinc-900" />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium text-zinc-900">{o.nome}</span>
                  <span className="block text-xs text-zinc-500">{o.codigo} · {o.status === 'ativa' ? 'em andamento' : o.status}</span>
                </span>
              </label>
            )
          })}
        </div>
        {tentou && erros.obras && <p className="mt-1.5 text-xs font-medium text-red-700" role="alert">{erros.obras}</p>}
      </fieldset>
      <div className="flex flex-col-reverse gap-2 border-t border-zinc-100 pt-4 sm:flex-row sm:justify-end">
        {onCancelar && <Button type="button" variant="secondary" onClick={onCancelar}>Cancelar</Button>}
        <Button type="submit" variant="primary" loading={salvar.isPending}>{funcionario ? 'Salvar alterações' : 'Cadastrar funcionário'}</Button>
      </div>
    </form>
  )
}

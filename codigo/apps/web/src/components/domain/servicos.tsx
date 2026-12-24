'use client'
import * as React from 'react'
import { Info, TrendingUp, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field, Input, InputAddon, Select, Textarea } from '@/components/ui/form'
import { useObras, useRepoMutation } from '@/data/hooks'
import { MOTIVO_MIN, motivoValido } from '@/data/rules'
import type { Servico, UnidadeMedida } from '@/data/types'
import { brl, UNIDADE_LABEL, UNIDADE_NOME } from '@/lib/format'

const CATEGORIAS = ['Alvenaria', 'Revestimento', 'Pisos', 'Pintura', 'Estrutura', 'Instalações', 'Acabamento', 'Cobertura', 'Outros']
const UNIDADES: UnidadeMedida[] = ['M2', 'ML', 'M3', 'UN', 'KG', 'HORA', 'PECA']
const parse = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'))

export function NovoServicoDialog({ open, onOpenChange, obraFixa }: { open: boolean; onOpenChange: (v: boolean) => void; obraFixa?: string }) {
  const { data: obras } = useObras()
  const [f, setF] = React.useState({ obra_id: obraFixa ?? '', nome: '', categoria: CATEGORIAS[0], unidade_medida: 'M2' as UnidadeMedida, valor_pagamento: '', valor_cobranca: '', quantidade_prevista: '' })
  const [tentou, setTentou] = React.useState(false)
  React.useEffect(() => {
    if (open) {
      setF({ obra_id: obraFixa ?? '', nome: '', categoria: CATEGORIAS[0], unidade_medida: 'M2', valor_pagamento: '', valor_cobranca: '', quantidade_prevista: '' })
      setTentou(false)
    }
  }, [open, obraFixa])
  const criar = useRepoMutation('criarServico', { sucesso: 'Serviço cadastrado', onSuccess: () => onOpenChange(false) })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const pag = parse(f.valor_pagamento)
  const cob = parse(f.valor_cobranca)
  const erros = {
    obra: !f.obra_id ? 'Selecione a obra.' : '',
    nome: f.nome.trim().length < 3 ? 'Informe o nome do serviço.' : '',
    pag: !(pag > 0) ? 'Informe o preço pago por unidade.' : '',
  }
  const u = UNIDADE_LABEL[f.unidade_medida]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Novo serviço" description="Serviços são cadastrados por obra, com o preço pago à equipe por unidade produzida." icon={Wrench} tone="brand" size="lg">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTentou(true)
            if (Object.values(erros).some(Boolean)) return
            criar.mutate([{ obra_id: f.obra_id, nome: f.nome, categoria: f.categoria, unidade_medida: f.unidade_medida, valor_pagamento: pag, valor_cobranca: cob > 0 ? cob : 0, quantidade_prevista: parse(f.quantidade_prevista) || 0 }])
          }}
        >
          <DialogBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {!obraFixa && (
              <Field label="Obra" htmlFor="s-obra" required error={tentou ? erros.obra || undefined : undefined} className="sm:col-span-2">
                <Select id="s-obra" value={f.obra_id} onChange={set('obra_id')}>
                  <option value="">Selecione</option>
                  {(obras ?? []).filter((o) => o.status !== 'encerrada').map((o) => (
                    <option key={o.id} value={o.id}>{o.codigo} · {o.nome}</option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Nome do serviço" htmlFor="s-nome" required error={tentou ? erros.nome || undefined : undefined} className="sm:col-span-2">
              <Input id="s-nome" value={f.nome} onChange={set('nome')} placeholder="Ex.: Reboco externo" />
            </Field>
            <Field label="Categoria" htmlFor="s-cat">
              <Select id="s-cat" value={f.categoria} onChange={set('categoria')}>
                {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Unidade de medida" htmlFor="s-un">
              <Select id="s-un" value={f.unidade_medida} onChange={set('unidade_medida')}>
                {UNIDADES.map((x) => <option key={x} value={x}>{UNIDADE_NOME[x]}</option>)}
              </Select>
            </Field>
            <Field label={`Preço pago à equipe por ${u}`} htmlFor="s-pag" required error={tentou ? erros.pag || undefined : undefined}>
              <InputAddon prefix="R$"><Input id="s-pag" inputMode="decimal" value={f.valor_pagamento} onChange={set('valor_pagamento')} className="num" /></InputAddon>
            </Field>
            <Field label={`Preço cobrado do cliente por ${u}`} htmlFor="s-cob" hint="Opcional. Usado para calcular margem.">
              <InputAddon prefix="R$"><Input id="s-cob" inputMode="decimal" value={f.valor_cobranca} onChange={set('valor_cobranca')} className="num" /></InputAddon>
            </Field>
            <Field label="Quantidade prevista" htmlFor="s-prev" hint="Opcional. Acompanha o avanço do serviço.">
              <InputAddon suffix={u}><Input id="s-prev" inputMode="decimal" value={f.quantidade_prevista} onChange={set('quantidade_prevista')} className="num" /></InputAddon>
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" loading={criar.isPending}>Cadastrar serviço</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Reajuste de preço: novo valor vale daqui em diante; medições antigas mantêm o preço da época (RN-001). */
export function ReajusteDialog({ servico, open, onOpenChange }: { servico: Servico; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [pag, setPag] = React.useState('')
  const [cob, setCob] = React.useState('')
  const [motivo, setMotivo] = React.useState('')
  const [tentou, setTentou] = React.useState(false)
  React.useEffect(() => {
    if (open) {
      setPag(String(servico.valor_pagamento).replace('.', ','))
      setCob(String(servico.valor_cobranca).replace('.', ','))
      setMotivo('')
      setTentou(false)
    }
  }, [open, servico])
  const alterar = useRepoMutation('alterarPreco', { sucesso: 'Novo preço em vigor a partir de hoje', onSuccess: () => onOpenChange(false) })
  const p = parse(pag)
  const variacao = servico.valor_pagamento ? ((p - servico.valor_pagamento) / servico.valor_pagamento) * 100 : 0
  const erros = { pag: !(p > 0) ? 'Informe um preço válido.' : p === servico.valor_pagamento && parse(cob) === servico.valor_cobranca ? 'Os preços são iguais aos atuais.' : '', motivo: !motivoValido(motivo) ? `Descreva o motivo (mínimo ${MOTIVO_MIN} caracteres).` : '' }
  const u = UNIDADE_LABEL[servico.unidade_medida]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Reajustar preço" description={servico.nome} icon={TrendingUp} tone="brand">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTentou(true)
            if (erros.pag || erros.motivo) return
            alterar.mutate([servico.id, { valor_pagamento: p, valor_cobranca: parse(cob) || 0, motivo }])
          }}
        >
          <DialogBody>
            <div className="flex gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-[13px] leading-snug text-sky-900">
              <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
              <p>O novo preço vale para medições registradas <strong>a partir de hoje</strong>. Medições anteriores continuam com o preço da época e não são recalculadas.</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={`Pago à equipe por ${u}`} htmlFor="r-pag" required error={tentou ? erros.pag || undefined : undefined} hint={`Atual: ${brl(servico.valor_pagamento)}${p > 0 && p !== servico.valor_pagamento ? ` · variação ${variacao > 0 ? '+' : ''}${variacao.toFixed(1).replace('.', ',')}%` : ''}`}>
                <InputAddon prefix="R$"><Input id="r-pag" inputMode="decimal" value={pag} onChange={(e) => setPag(e.target.value)} className="num" /></InputAddon>
              </Field>
              <Field label={`Cobrado do cliente por ${u}`} htmlFor="r-cob" hint={`Atual: ${brl(servico.valor_cobranca)}`}>
                <InputAddon prefix="R$"><Input id="r-cob" inputMode="decimal" value={cob} onChange={(e) => setCob(e.target.value)} className="num" /></InputAddon>
              </Field>
            </div>
            <Field label="Motivo do reajuste" htmlFor="r-motivo" required error={tentou ? erros.motivo || undefined : undefined} hint="Fica registrado no histórico de preços.">
              <Textarea id="r-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: acordo coletivo da categoria" />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" loading={alterar.isPending}>Aplicar novo preço</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

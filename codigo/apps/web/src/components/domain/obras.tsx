'use client'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, InputAddon, Select } from '@/components/ui/form'
import { useRepoMutation, useUsuarios } from '@/data/hooks'
import type { ObraResumo } from '@/data'
import type { Periodicidade } from '@/data/types'
import { addDays, hojeISO } from '@/lib/dates'

const TIPOS = ['Residencial multifamiliar', 'Residencial vertical', 'Residencial horizontal', 'Comercial', 'Comercial / saúde', 'Industrial', 'Reforma institucional', 'Infraestrutura']

export function ObraForm({ obra }: { obra?: ObraResumo }) {
  const router = useRouter()
  const { data: usuarios } = useUsuarios()
  const engenheiros = (usuarios ?? []).filter((u) => u.perfil === 'ENGENHEIRO')
  const [f, setF] = React.useState({
    nome: obra?.nome ?? '',
    cliente: obra?.cliente ?? '',
    endereco: obra?.endereco ?? '',
    cidade: obra?.cidade ?? 'Recife, PE',
    tipo: obra?.tipo ?? TIPOS[0],
    data_inicio: obra?.data_inicio ?? hojeISO(),
    data_prev_fim: obra?.data_prev_fim ?? addDays(hojeISO(), 240),
    valor_contrato: obra ? String(obra.valor_contrato) : '',
    periodicidade: (obra?.periodicidade ?? 'quinzenal') as Periodicidade,
    responsavel_id: obra?.responsavel_id ?? '',
  })
  const [tentou, setTentou] = React.useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })

  React.useEffect(() => {
    if (!f.responsavel_id && engenheiros[0]) setF((x) => ({ ...x, responsavel_id: engenheiros[0].id }))
  }, [engenheiros, f.responsavel_id])

  const salvar = useRepoMutation('salvarObra', {
    sucesso: obra ? 'Alterações da obra salvas' : 'Obra cadastrada',
    onSuccess: (o) => router.push(`/obras/${o.id}`),
  })

  const valor = Number(f.valor_contrato.replace(/\./g, '').replace(',', '.'))
  const erros = {
    nome: f.nome.trim().length < 3 ? 'Informe o nome da obra.' : '',
    cliente: !f.cliente.trim() ? 'Informe o cliente.' : '',
    endereco: !f.endereco.trim() ? 'Informe o endereço.' : '',
    datas: f.data_prev_fim < f.data_inicio ? 'O término previsto deve ser depois do início.' : '',
    valor: !(valor > 0) ? 'Informe o valor do contrato.' : '',
  }
  const e = (k: keyof typeof erros) => (tentou ? erros[k] || undefined : undefined)

  return (
    <form
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault()
        setTentou(true)
        if (Object.values(erros).some(Boolean)) return
        salvar.mutate([{ id: obra?.id, ...f, valor_contrato: valor }])
      }}
      className="space-y-6"
    >
      <Card className="p-5 sm:p-6">
        <h2 className="text-[15px] font-semibold text-zinc-900">Identificação</h2>
        <p className="mt-0.5 text-[13px] text-zinc-500">Como a obra aparece nas medições, relatórios e pagamentos.</p>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nome da obra" htmlFor="o-nome" required error={e('nome')} className="sm:col-span-2">
            <Input id="o-nome" value={f.nome} onChange={set('nome')} placeholder="Ex.: Residencial Parque das Palmeiras" aria-invalid={!!e('nome')} />
          </Field>
          <Field label="Cliente" htmlFor="o-cliente" required error={e('cliente')}>
            <Input id="o-cliente" value={f.cliente} onChange={set('cliente')} aria-invalid={!!e('cliente')} />
          </Field>
          <Field label="Tipo de obra" htmlFor="o-tipo">
            <Select id="o-tipo" value={f.tipo} onChange={set('tipo')}>
              {TIPOS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Endereço" htmlFor="o-end" required error={e('endereco')}>
            <Input id="o-end" value={f.endereco} onChange={set('endereco')} placeholder="Rua, número, bairro" aria-invalid={!!e('endereco')} />
          </Field>
          <Field label="Cidade" htmlFor="o-cidade">
            <Input id="o-cidade" value={f.cidade} onChange={set('cidade')} />
          </Field>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-[15px] font-semibold text-zinc-900">Contrato, prazo e pagamento</h2>
        <p className="mt-0.5 text-[13px] text-zinc-500">A periodicidade define como a produção da equipe é fechada para pagamento.</p>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Valor do contrato" htmlFor="o-valor" required error={e('valor')}>
            <InputAddon prefix="R$">
              <Input id="o-valor" inputMode="decimal" value={f.valor_contrato} onChange={(ev) => setF({ ...f, valor_contrato: ev.target.value.replace(/[^\d.,]/g, '') })} className="num" aria-invalid={!!e('valor')} />
            </InputAddon>
          </Field>
          <Field label="Início" htmlFor="o-ini" required>
            <Input id="o-ini" type="date" value={f.data_inicio} onChange={set('data_inicio')} />
          </Field>
          <Field label="Término previsto" htmlFor="o-fim" required error={e('datas')}>
            <Input id="o-fim" type="date" value={f.data_prev_fim} onChange={set('data_prev_fim')} aria-invalid={!!e('datas')} />
          </Field>
          <Field label="Periodicidade de pagamento" htmlFor="o-per" hint="Padrão: quinzenal (RN-012).">
            <Select id="o-per" value={f.periodicidade} onChange={set('periodicidade')}>
              <option value="semanal">Semanal</option>
              <option value="quinzenal">Quinzenal</option>
              <option value="mensal">Mensal</option>
            </Select>
          </Field>
          <Field label="Engenheiro responsável" htmlFor="o-eng" hint="Só ele registra medições nesta obra, além do gestor.">
            <Select id="o-eng" value={f.responsavel_id} onChange={set('responsavel_id')}>
              {engenheiros.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={salvar.isPending}>
          {obra ? 'Salvar alterações' : 'Cadastrar obra'}
        </Button>
      </div>
    </form>
  )
}

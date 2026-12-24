import { useState } from 'react'
import { useAvanco } from '@/data/avanco-api'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/form'
import { Progress } from '@/components/ui/misc'
import { PageHeader } from '@/components/layout/PageHeader'
export function AvancoApi() {
  const a = useAvanco()
  const { gestor, acesso, obras, salvar, catalogo } = a
  const [id, editar] = useState('')
  const [valor, definir] = useState('')
  function abrir(obra: string, n: number | null) {
    salvar.reset()
    editar(obra)
    definir(n == null ? '' : String(n).replace('.', ','))
  }
  function enviar() {
    if (!gestor || !id || salvar.isPending) return
    salvar.mutate({ id, valor }, { onSuccess: () => editar('') })
  }
  if (!acesso) return <p>Sem acesso às obras.</p>
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHeader title="Obras" description="Acompanhe o avanço físico de cada obra." />
      {gestor && !a.form && (
        <Button disabled={a.gravar.isPending} onClick={() => a.iniciar()}>
          {'Cadastrar obra'}
        </Button>
      )}
      {a.gravar.isSuccess && !a.form && <p>Obra salva.</p>}
      {gestor && a.form && (
        <section className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2">
          <p>{a.alvo ? 'Editar obra' : 'Nova obra'}</p>
          {a.campos.map((k) => (
            <label className="block text-sm" key={k}>
              {a.camposObra[k]}
              <Input
                disabled={a.gravar.isPending}
                value={a.form?.[k] ?? ''}
                onChange={(e) => a.definir({ ...a.form, [k]: e.target.value })}
              />
            </label>
          ))}
          <label className="text-sm">
            Periodicidade da folha
            <select
              className="block w-full rounded-md border p-2"
              disabled={a.gravar.isPending}
              value={a.form.periodicidade}
              onChange={(e) => a.definir({ ...a.form, periodicidade: e.target.value })}
            >
              <option value="" disabled>
                Sem definição
              </option>
              {a.frequencias.map((p) => (
                <option key={p.valor} value={p.valor}>
                  {p.rotulo}
                </option>
              ))}
            </select>
          </label>
          {a.gravar.error && <p>{a.gravar.error.message}</p>}
          <Button disabled={a.gravar.isPending} onClick={() => a.form && a.gravar.mutate(a.form)}>
            {'Salvar obra'}
          </Button>
          <Button disabled={a.gravar.isPending} onClick={() => a.definir(undefined)}>
            {'Cancelar cadastro'}
          </Button>
        </section>
      )}
      {obras.isLoading && <p>Carregando obras…</p>}
      {obras.error && (
        <Button onClick={() => obras.refetch()}>Falha ao carregar. Tentar novamente</Button>
      )}
      {obras.data?.length === 0 && <p>Nenhuma obra disponível.</p>}
      {obras.data?.map((o) => {
        const n = o.avanco_fisico
        const texto = n == null ? 'Não informado' : String(n).replace('.', ',') + '%'
        const salvo = salvar.isSuccess && salvar.data.id === o.id
        return (
          <article key={o.id} className="space-y-3 rounded-xl border bg-white p-5 text-sm">
            <div className="flex items-start justify-between gap-3">
              <h2 className="break-words font-semibold text-base min-w-0">{o.nome}</h2>
              <span className="capitalize text-zinc-600">{o.status}</span>
            </div>
            <div className="flex justify-between">
              <span>Avanço físico</span>
              <strong>{texto}</strong>
            </div>
            {n != null && <Progress value={n} tone="brand" label={'Avanço físico de ' + o.nome} />}
            <Button
              disabled={a.gravar.isPending}
              onClick={() => a.mostrar(a.detalhe === o.id ? '' : o.id)}
            >
              {a.detalhe === o.id ? 'Ocultar detalhes' : 'Ver detalhes'}
            </Button>
            {a.detalhe === o.id && (
              <>
                <p>Código · {o.codigo ?? '—'}</p>
                {a.campos
                  .filter((k) => k !== 'nome')
                  .map((k) => (
                    <p key={k}>
                      {a.camposObra[k]} · {o[k] || '—'}
                    </p>
                  ))}
                <p>Folha · {o.periodicidade || 'Sem definição'}</p>
              </>
            )}
            {gestor && !a.form && (
              <Button disabled={a.gravar.isPending} onClick={() => a.iniciar(o)}>
                {'Editar obra'}
              </Button>
            )}
            {salvo && <p role="status">Avanço atualizado.</p>}
            {gestor &&
              (id === o.id ? (
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault()
                    enviar()
                  }}
                >
                  <label className="block">
                    Novo avanço (%)
                    <Input
                      inputMode="decimal"
                      disabled={salvar.isPending}
                      value={valor}
                      onChange={(e) => definir(e.target.value)}
                    />
                  </label>
                  {salvar.error && (
                    <p role="alert" className="text-red-700">
                      {salvar.error.message}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={salvar.isPending}>
                      Salvar avanço
                    </Button>
                    <Button
                      variant="secondary"
                      type="button"
                      disabled={salvar.isPending}
                      onClick={() => abrir('', null)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </form>
              ) : (
                <Button disabled={salvar.isPending} onClick={() => abrir(o.id, n)}>
                  Atualizar avanço
                </Button>
              ))}
            {catalogo && (
              <Link className="block underline" href={'/obras/' + o.id + '/servicos'}>
                Serviços da obra
              </Link>
            )}
          </article>
        )
      })}
    </div>
  )
}

import { useState } from 'react'
import { useAvanco } from '@/data/avanco-api'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/form'
import { Progress } from '@/components/ui/misc'
import { PageHeader } from '@/components/layout/PageHeader'
export function AvancoApi() {
  const { gestor, acesso, obras, salvar, catalogo } = useAvanco()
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

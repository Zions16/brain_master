'use client'
import { useAcessos } from '@/data/acessos'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/form'
import { PERFIL_LABEL } from '@/lib/perfis'

const bloco = 'rounded-xl border bg-white p-5 space-y-4 text-sm'
export function AcessosApi() {
  const a = useAcessos()
  const { data, isError, refetch } = a.consulta
  if (!a.gestor) return <p>Acesso restrito ao gestor.</p>
  if (a.codigo)
    return (
      <section className={bloco}>
        <h2 className="font-semibold">Código de {a.codigo.nome}</h2>
        <p>Entregue o código diretamente ao engenheiro. Ele só aparece agora.</p>
        <code className="block text-xl">{a.codigo.codigo_acesso}</code>
        <Button onClick={a.ocultar}>Ocultar e voltar</Button>
      </section>
    )
  if (isError) return <Button onClick={() => refetch()}>Falha ao carregar. Tentar novamente</Button>
  if (!data) return <p role="status">Carregando acessos…</p>
  return (
    <main className="space-y-5">
      <PageHeader
        title="Usuários e acessos"
        description="Engenheiros entram por código. Os demais usuários recebem um convite por e-mail."
      />
      {a.erro && (
        <p role="alert" className="text-red-700">
          {a.erro}
        </p>
      )}
      {a.aviso && (
        <p role="status" className="text-emerald-800">
          {a.aviso}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <form
          className={bloco}
          onSubmit={(e) => {
            e.preventDefault()
            a.criar()
          }}
        >
          <h2 className="font-semibold">Novo engenheiro</h2>
          <label className="block">
            Nome completo
            <Input required maxLength={100} value={a.nome} onChange={(e) => a.setNome(e.target.value)} />
          </label>
          <Button type="submit" disabled={a.ocupado || a.nome.trim().length < 2}>
            Criar e gerar código
          </Button>
        </form>
        <form
          className={bloco}
          onSubmit={(e) => {
            e.preventDefault()
            if (
              window.confirm(
                'Convidar ' +
                  a.email +
                  ' como ' +
                  PERFIL_LABEL[a.perfil] +
                  '? Um convite anterior pendente será substituído.'
              )
            )
              a.convidar()
          }}
        >
          <h2 className="font-semibold">Convite por e-mail</h2>
          <label className="block">
            E-mail
            <Input required type="email" maxLength={254} value={a.email} onChange={(e) => a.setEmail(e.target.value)} />
          </label>
          <label className="block">
            Perfil
            <select
              className="block w-full rounded-lg border p-2"
              value={a.perfil}
              onChange={(e) => a.setPerfil(e.target.value as typeof a.perfil)}
            >
              <option value="FINANCEIRO">Financeiro</option>
              <option value="COMPRAS">Compras</option>
              <option value="GESTOR">Gestor</option>
            </select>
          </label>
          <Button type="submit" disabled={a.ocupado || !a.email.trim()}>
            Enviar convite
          </Button>
        </form>
      </div>
      <section className={bloco}>
        <h2 className="font-semibold">Equipe · {data.usuarios.length}</h2>
        {data.usuarios.map((u) => (
          <article key={u.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <div className="min-w-0 break-words">
              <strong>{u.nome}</strong>
              <p>
                {PERFIL_LABEL[u.perfil]} · {u.ativo ? 'Ativo' : 'Inativo'}
              </p>
            </div>
            {u.perfil === 'ENGENHEIRO' && u.ativo && (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  disabled={a.ocupado}
                  onClick={() => {
                    if (
                      window.confirm(
                        'Gerar código para ' + u.nome + '? O código anterior e as sessões serão invalidados.'
                      )
                    )
                      a.renovar(u.id)
                  }}
                >
                  Gerar novo código
                </Button>
                {u.codigo_acesso_gerado_em && (
                  <Button
                    variant="ghost"
                    disabled={a.ocupado}
                    onClick={() => {
                      if (window.confirm('Revogar o código de ' + u.nome + ' e encerrar as sessões?')) a.revogar(u.id)
                    }}
                  >
                    Revogar código
                  </Button>
                )}
              </div>
            )}
          </article>
        ))}
      </section>
      <section className={bloco}>
        <h2 className="font-semibold">Convites</h2>
        {!data.convites.length && <p>Nenhum convite registrado.</p>}
        {data.convites.map((c) => (
          <article key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <div className="min-w-0 break-all">
              <strong>{c.email}</strong>
              <p>
                {PERFIL_LABEL[c.perfil]} · {c.situacao}
              </p>
            </div>
            {c.situacao === 'pendente' && (
              <Button
                variant="ghost"
                disabled={a.ocupado}
                onClick={() => {
                  if (window.confirm('Cancelar convite para ' + c.email + '?')) a.cancelar(c.id)
                }}
              >
                Cancelar convite
              </Button>
            )}
          </article>
        ))}
      </section>
    </main>
  )
}

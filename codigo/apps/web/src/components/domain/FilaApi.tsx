import { useFila } from '@/data/aprovacoes-api'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/form'
export function FilaApi() {
  const a = useFila()
  const ocupado = a.salvar.isPending
  const rejeitar = a.acao === 'rejeitar'
  function botao(titulo: string, acao: () => void) {
    return (
      <Button disabled={ocupado} onClick={acao}>
        {titulo}
      </Button>
    )
  }
  return (
    <div className="mx-auto max-w-3xl space-y-4 text-sm">
      <PageHeader
        title="Aprovações"
        description="Confira os dados antes de decidir. Só medições aprovadas entram no pagamento."
      />
      {!a.gestor ? (
        <p>Acesso exclusivo do gestor.</p>
      ) : a.fila.error ? (
        botao('Falha ao carregar. Tentar novamente', () => a.fila.refetch())
      ) : a.fila.isLoading ? (
        <p>Carregando…</p>
      ) : (
        <>
          {a.salvar.isSuccess && <p>{rejeitar ? 'Medição rejeitada.' : 'Medição aprovada.'}</p>}
          {a.fila.data?.length === 0 && <p>Nenhuma medição pendente.</p>}
          {a.fila.data?.map((m) => (
            <article
              className="space-y-3 rounded-xl border bg-white p-5 [&>button]:mr-2 [&>p:first-child]:font-semibold"
              key={m.id}
            >
              <p>
                {m.obra.nome} · {m.funcionario?.nome}
              </p>
              <p>
                {m.data.split('-').reverse().join('/')} · {m.servico?.nome}
              </p>
              <p>
                {String(m.quantidade).replace('.', ',')} {m.servico?.unidade_medida} · R${' '}
                {Number(m.valor_calculado).toFixed(2).replace('.', ',')}
              </p>
              {a.id === m.id ? (
                <>
                  {rejeitar ? (
                    <label className="block">
                      Motivo da rejeição
                      <Input
                        value={a.motivo}
                        onChange={(e) => a.escrever(e.target.value)}
                        disabled={ocupado}
                        maxLength={500}
                      />
                    </label>
                  ) : (
                    <p>Incluir esta medição na produção aprovada?</p>
                  )}
                  {a.salvar.error && <p>{a.salvar.error.message}</p>}
                  {botao(rejeitar ? 'Confirmar rejeição' : 'Confirmar aprovação', a.confirmar)}
                  {botao('Cancelar', () => a.abrir('', 'aprovar'))}
                </>
              ) : (
                <>
                  {botao('Aprovar', () => a.abrir(m.id, 'aprovar'))}
                  {botao('Rejeitar', () => a.abrir(m.id, 'rejeitar'))}
                </>
              )}
            </article>
          ))}
        </>
      )}
    </div>
  )
}

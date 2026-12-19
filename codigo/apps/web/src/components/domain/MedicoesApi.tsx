import { resumoEvento } from '@brain-master/api-client'
import { useMedidas } from '@/data/medicoes-api'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/form'
export function MedicoesApi({ inicial = '' }: { inicial?: string; nova?: boolean }) {
  const a = useMedidas(inicial)
  const c = a.campos
  const ocupado = a.salvar.isPending || a.corrigir.isPending
  const desabilitado =
    ocupado ||
    !a.pessoas.some((p) => p.id === c.funcionario_id) ||
    !a.itens.some((s) => s.id === c.servico_id)
  const servicos = a.itens.map((s) => ({ ...s, nome: s.nome + ' · ' + s.unidade_medida }))
  function selecao(
    titulo: string,
    valor: string,
    dados: { id: string; nome: string }[],
    mudar: (v: string) => void
  ) {
    return (
      <label className="block">
        {titulo}
        <select
          className="block w-full rounded-lg border bg-white p-2"
          disabled={ocupado}
          value={valor}
          onChange={(e) => mudar(e.target.value)}
        >
          <option value="" disabled>
            Selecione
          </option>
          {dados.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nome}
            </option>
          ))}
        </select>
      </label>
    )
  }
  function entrada(titulo: string, k: 'data' | 'quantidade' | 'observacao') {
    return (
      <label className="block">
        {titulo}
        <Input
          disabled={ocupado}
          type={k === 'data' ? 'date' : 'text'}
          inputMode={k === 'quantidade' ? 'decimal' : 'text'}
          maxLength={500}
          value={c[k]}
          onChange={(e) => a.campo(k, e.target.value)}
        />
      </label>
    )
  }
  return (
    <div className="mx-auto max-w-3xl space-y-4 text-sm">
      <PageHeader
        title="Medições"
        description="Registre a produção e confira os lançamentos por obra."
      />
      {!a.acesso ? (
        <p>Sem acesso às medições.</p>
      ) : (
        <>
          {selecao('Obra', a.obra, a.obras.data ?? [], a.trocar)}
          {a.falha ? (
            <Button onClick={() => a.falha?.refetch()}>Falha ao carregar. Tentar novamente</Button>
          ) : a.carregando ? (
            <p>Carregando…</p>
          ) : !a.obra ? (
            <p>Selecione uma obra disponível.</p>
          ) : (
            <>
              {a.registrar && (
                <article className="space-y-3 rounded-xl border bg-white p-4 [&>p:first-child]:font-semibold">
                  <p>Nova medição</p>
                  {!a.pessoas.length || !servicos.length ? (
                    <p>É necessário ter funcionário vinculado e serviço ativo nesta obra.</p>
                  ) : (
                    <>
                      {selecao('Funcionário', c.funcionario_id, a.pessoas, (v) =>
                        a.campo('funcionario_id', v)
                      )}
                      {selecao('Serviço', c.servico_id, servicos, (v) => a.campo('servico_id', v))}
                      {entrada('Data da produção (AAAA-MM-DD)', 'data')}
                      {entrada('Quantidade', 'quantidade')}
                      {entrada('Observação (opcional)', 'observacao')}
                      <Button variant="primary" disabled={desabilitado} onClick={a.enviar}>
                        Registrar medição
                      </Button>
                      {a.salvar.error && <p role="alert">{a.salvar.error.message}</p>}
                      {a.salvar.isSuccess && <p role="status">{a.aviso}</p>}
                    </>
                  )}
                </article>
              )}
              <p>Lançamentos da obra</p>
              {a.lista.data?.length === 0 && <p>Nenhuma medição registrada.</p>}
              {a.lista.data?.map((m) => (
                <article
                  className="space-y-3 rounded-xl border bg-white p-4 [&>p:first-child]:font-semibold"
                  key={m.id}
                >
                  <p>
                    {m.funcionario?.nome} · {m.servico?.nome}
                  </p>
                  <p>
                    {m.data.split('-').reverse().join('/')} ·{' '}
                    {String(m.quantidade).replace('.', ',')} {m.servico?.unidade_medida}
                  </p>
                  <p>
                    {m.status === 'pendente_aprovacao'
                      ? 'Aguardando aprovação'
                      : m.status.replace(/_/g, ' ')}{' '}
                    · R$ {Number(m.valor_calculado).toFixed(2).replace('.', ',')}
                  </p>
                  {a.registrar &&
                    (a.id !== m.id ? (
                      <Button disabled={ocupado} onClick={() => a.selecionar(m.id)}>
                        Histórico e correção
                      </Button>
                    ) : (
                      <>
                        {a.corrigir.isSuccess && <p>Correção enviada para aprovação.</p>}
                        {a.historico.isLoading && <p>Carregando histórico…</p>}
                        {a.historico.error && (
                          <Button onClick={() => a.historico.refetch()}>
                            Tentar carregar histórico
                          </Button>
                        )}
                        {a.historico.data?.length === 0 && <p>Sem alterações anteriores.</p>}
                        {a.historico.data?.map((e) => (
                          <div className="border-l-2 pl-3 text-sm break-words" key={e.id}>
                            <p>{resumoEvento(e)}</p>
                            <p>{e.motivo}</p>
                            <p>
                              {e.alterado_por_usuario?.nome} ·{' '}
                              {new Date(e.data_alteracao).toLocaleString('pt-BR')}
                            </p>
                          </div>
                        ))}
                        {['ativa', 'pendente', 'pendente_aprovacao'].includes(m.status) && (
                          <>
                            <p>
                              A versão atual será preservada. A nova quantidade precisará de
                              aprovação.
                            </p>
                            <label className="block">
                              Quantidade corrigida
                              <Input
                                inputMode="decimal"
                                disabled={ocupado}
                                value={a.quantidade}
                                onChange={(e) => a.alterar(e.target.value)}
                              />
                            </label>
                            <label className="block">
                              Motivo da correção
                              <Input
                                maxLength={500}
                                disabled={ocupado}
                                value={a.motivo}
                                onChange={(e) => a.justificar(e.target.value)}
                              />
                            </label>
                            {a.corrigir.error && <p>{a.corrigir.error.message}</p>}
                            <Button disabled={ocupado} onClick={() => a.corrigir.mutate()}>
                              Enviar correção
                            </Button>
                          </>
                        )}
                        <Button disabled={ocupado} onClick={() => a.selecionar('')}>
                          Fechar histórico
                        </Button>
                      </>
                    ))}
                </article>
              ))}
            </>
          )}
        </>
      )}
    </div>
  )
}

'use client'
import { useCatalogo } from '@/data/servicos-api'
import { exibirPreco, unidadesServico } from '@brain-master/api-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/form'
import { PageHeader } from '@/components/layout/PageHeader'
const bloco = 'space-y-3 rounded-xl border bg-white p-4 text-sm'
const seletor = 'block w-full rounded-lg border bg-white p-2'
export function CatalogoApi({ fixa }: { fixa?: string }) {
  const a = useCatalogo(fixa)
  if (!a.acesso) return <p>Sem acesso ao catálogo.</p>
  const novo = a.id === 'novo'
  const falha = a.obras.error ? a.obras : a.lista.error ? a.lista : null
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHeader title="Serviços e preços" description="Consulte os preços unitários de cada obra." />
      {!fixa && !!a.obras.data?.length && (
        <label className="block text-sm">
          Obra
          <select className={seletor} value={a.obra} disabled={a.ocupado} onChange={(e) => a.trocar(e.target.value)}>
            {a.obras.data.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </select>
        </label>
      )}
      {falha ? (
        <Button onClick={() => falha.refetch()}>Falha ao consultar. Tentar novamente</Button>
      ) : a.obras.isLoading || a.lista.isLoading ? (
        <p>Carregando serviços…</p>
      ) : !a.obra ? (
        <p>Nenhuma obra disponível.</p>
      ) : (
        <>
          {a.gestor && !novo && (
            <Button disabled={a.ocupado} onClick={() => a.abrir('novo')}>
              Novo serviço
            </Button>
          )}
          {a.aviso && (
            <p role="status" className="text-emerald-800">
              {a.aviso}
            </p>
          )}
          {(novo || a.item) && (
            <section className={bloco}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">{novo ? 'Cadastrar serviço' : a.item?.nome}</h2>
                <Button variant="ghost" disabled={a.ocupado} onClick={() => a.abrir('')}>
                  Fechar
                </Button>
              </div>
              {a.gestor && (novo || a.item?.ativo) && (
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault()
                    a.salvar()
                  }}
                >
                  {novo ? (
                    <>
                      <label className="block">
                        Nome do serviço
                        <Input required maxLength={150} value={a.nome} onChange={(e) => a.setNome(e.target.value)} />
                      </label>
                      <label className="block">
                        Unidade
                        <select
                          className={seletor}
                          value={a.unidade}
                          onChange={(e) => a.setUnidade(e.target.value as typeof a.unidade)}
                        >
                          {unidadesServico.map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        Tipo de cobrança
                        <select
                          className={seletor}
                          value={a.tipo}
                          onChange={(e) => a.setTipo(e.target.value as typeof a.tipo)}
                        >
                          <option value="empreitada">Empreitada</option>
                          <option value="diaria">Diária</option>
                        </select>
                      </label>
                    </>
                  ) : (
                    <p>Preencha apenas os preços que deseja alterar. Os valores anteriores ficam no histórico.</p>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label>
                      Pagamento (R$)
                      <Input
                        inputMode="decimal"
                        required={novo}
                        value={a.pagamento}
                        placeholder={novo ? '0,00' : exibirPreco(a.item?.valor_pagamento)}
                        onChange={(e) => a.setPagamento(e.target.value)}
                      />
                    </label>
                    <label>
                      Cobrança (R$)
                      <Input
                        inputMode="decimal"
                        value={a.cobranca}
                        placeholder={novo ? 'Opcional' : exibirPreco(a.item?.valor_cobranca)}
                        onChange={(e) => a.setCobranca(e.target.value)}
                      />
                    </label>
                  </div>
                  {!novo && (
                    <label className="block">
                      Motivo do reajuste
                      <Input required maxLength={240} value={a.motivo} onChange={(e) => a.setMotivo(e.target.value)} />
                    </label>
                  )}
                  {a.erro && (
                    <p role="alert" className="text-red-700">
                      {a.erro}
                    </p>
                  )}
                  <Button type="submit" disabled={a.ocupado}>
                    {novo ? 'Cadastrar serviço' : 'Salvar reajuste'}
                  </Button>
                </form>
              )}
              {a.item && a.financeiro && (
                <>
                  <h3 className="font-semibold">Histórico de preços</h3>
                  {a.historico.isLoading && <p>Consultando histórico…</p>}
                  {a.historico.error && <Button onClick={() => a.historico.refetch()}>Recarregar histórico</Button>}
                  {a.historico.data?.map((h, i) => (
                    <article className="border-t pt-3" key={i}>
                      <p>
                        {new Date(h.vigente_desde).toLocaleString('pt-BR')} · {h.motivo}
                      </p>
                      <p>
                        Pagamento {exibirPreco(h.valor_pagamento)} · Cobrança {exibirPreco(h.valor_cobranca)}
                      </p>
                    </article>
                  ))}
                </>
              )}
            </section>
          )}
          {!a.lista.data?.length && <p>Nenhum serviço cadastrado nesta obra.</p>}
          {a.lista.data?.map((s) => (
            <article className={bloco} key={s.id}>
              <h3 className="font-semibold">
                {s.nome} · {s.unidade_medida}
                {s.ativo ? '' : ' · Inativo'}
              </h3>
              <p>
                Pagamento {exibirPreco(s.valor_pagamento)}
                {a.financeiro && ' · Cobrança ' + exibirPreco(s.valor_cobranca)}
              </p>
              {a.financeiro && (
                <Button
                  variant="ghost"
                  disabled={a.ocupado}
                  onClick={() => {
                    a.abrir(s.id)
                    window.scrollTo(0, 0)
                  }}
                >
                  {a.gestor && s.ativo ? 'Reajustar e ver histórico' : 'Ver histórico'}
                </Button>
              )}
            </article>
          ))}
        </>
      )}
    </div>
  )
}

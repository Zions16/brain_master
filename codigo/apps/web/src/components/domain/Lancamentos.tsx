import { CompararCaixa } from './CompararCaixa'
import {
  categorias,
  moeda,
  resultadoObras,
  hojeRecife,
  situacao,
  reaisPessoais,
  type ResumoObra,
} from '@brain-master/api-client'
import { useLancamentos } from '@/data/financeiro-api'

export function Lancamentos({ obras, escopo }: { obras: ResumoObra[]; escopo: string }) {
  const a = useLancamentos(escopo)
  const r = a.q.data && !a.q.error ? resultadoObras(obras, a.q.data.itens, a.q.data.folha) : null
  const opcoes = [
    { valor: '', rotulo: 'Empresa inteira' },
    ...obras.map((o) => ({ valor: o.id, rotulo: o.nome })),
  ]
  return (
    <section className="space-y-3 rounded-xl border bg-slate-50 p-4 text-sm break-words">
      <p>Contas a pagar e receber</p>
      <p>
        A folha realizada entra automaticamente pela data do pagamento. Não a lance de novo. A baixa
        manual não movimenta dinheiro.
      </p>
      {r && (
        <>
          {a.q.data && <CompararCaixa dados={a.q.data} />}
          <p>Acumulado de todos os períodos</p>
          <p>A pagar · {moeda(r.pagar)}</p>
          <p>A receber · {moeda(r.receber)}</p>
          <p>Faturado · {moeda(r.faturado)}</p>
          <p>Recebidos · {moeda(r.recebido)}</p>
          <p>Pagos · {moeda(r.pago)}</p>
          <p>Folha realizada · {moeda(r.folhaPaga)}</p>
          <p>Saídas consolidadas · {moeda(r.saidas)}</p>
          <p>Saldo consolidado · {moeda(r.saldo)}</p>
          {!!a.q.data?.duplicados && <p>Duplicados ignorados · {a.q.data.duplicados}</p>}
          {!!a.q.data?.sem_data && <p>Pagamentos sem data fora do caixa · {a.q.data.sem_data}</p>}
          {r.meses.map(([mes, x]) => (
            <section key={mes} className="rounded-lg border bg-white p-3">
              {x.impostos > BigInt(0) && <p>Impostos por competência · {moeda(x.impostos)}</p>}
              <p>Lançamentos de {mes.split('-').reverse().join('/')}</p>
              <p>
                Emissão · {moeda(x.emitido)} · Despesas e custos por competência ·{' '}
                {moeda(x.despesas)}
              </p>
              <p>
                Entradas · {moeda(x.entradas)} · Saídas · {moeda(x.saidas)}
              </p>
              <p>
                Folha · {moeda(x.folha)} · Saldo do mês · {moeda(x.entradas - x.saidas)}
              </p>
            </section>
          ))}
          <p>Resultado acumulado por obra · Despesas gerais rateadas pela receita medida.</p>
          <p>Empresa antes dos impostos · {moeda(r.resultadoEmpresa)}</p>
          {r.impostos === null ? (
            <p>Impostos — não lançados</p>
          ) : (
            <>
              <p>Impostos informados · {moeda(r.impostos)}</p>
              <p>Da empresa, sem rateio · {moeda(r.impostoEmpresa)}</p>
              <p>Resultado após impostos informados · {moeda(r.resultadoEmpresa - r.impostos)}</p>
            </>
          )}
          {Number(r.semRateio) > 0 && <p>Sem receita para ratear · {moeda(r.semRateio)}</p>}
          {r.obras.map((x, i) => (
            <section key={x.id} className="rounded-lg border bg-white p-3">
              <p>{obras[i]?.nome}</p>
              <p>
                Materiais · {moeda(x.material)} · Outros custos diretos · {moeda(x.outro)}
              </p>
              <p>Custos diretos com mão de obra · {moeda(x.custo)}</p>
              <p>
                Administrativas · {moeda(x.administrativa)} · Operacionais · {moeda(x.operacional)}
              </p>
              <p>
                Lucro bruto · {moeda(x.bruto)} · Margem bruta · {x.margem}
              </p>
              {x.imposto > BigInt(0) && <p>Imposto da obra · {moeda(x.imposto)}</p>}
              <p>Resultado antes dos impostos · {moeda(x.resultado)}</p>
            </section>
          ))}
        </>
      )}
      {a.erro && <p>{a.erro}</p>}
      {a.q.error && (
        <button
          type="button"
          className="rounded-lg border bg-white px-3 py-2 text-sm font-medium"
          disabled={a.ocupado}
          onClick={() => a.q.refetch()}
        >
          Recarregar lançamentos
        </button>
      )}
      {!a.aberto && !a.alvo && (
        <button
          type="button"
          className="rounded-lg border bg-white px-3 py-2 text-sm font-medium"
          disabled={a.ocupado}
          onClick={() => {
            a.falha('')
            a.abrir(true)
          }}
        >
          Novo lançamento
        </button>
      )}
      {a.aberto && (
        <>
          <label className="block text-sm">
            Categoria
            <select
              aria-label="Categoria"
              className="block w-full rounded-lg border bg-white p-2"
              disabled={a.ocupado}
              value={a.form.categoria}
              onChange={(e) => {
                const v = e.target.value
                a.set({ ...a.form, categoria: v as typeof a.form.categoria })
              }}
            >
              {a.tipos.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Obra do lançamento
            <select
              aria-label="Obra do lançamento"
              className="block w-full rounded-lg border bg-white p-2"
              disabled={a.ocupado}
              value={a.form.obra_id}
              onChange={(e) => {
                const v = e.target.value
                a.set({ ...a.form, obra_id: v })
              }}
            >
              {opcoes.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Descrição
            <input
              aria-label="Descrição"
              className="block w-full rounded-lg border bg-white p-2"
              disabled={a.ocupado}
              value={a.form.descricao}
              onChange={(e) => {
                const v = e.target.value
                a.set({ ...a.form, descricao: v })
              }}
            />
          </label>
          <label className="block text-sm">
            Valor (R$)
            <input
              aria-label="Valor (R$)"
              className="block w-full rounded-lg border bg-white p-2"
              disabled={a.ocupado}
              value={a.form.valor}
              onChange={(e) => {
                const v = e.target.value
                a.set({ ...a.form, valor: v })
              }}
            />
          </label>
          <label className="block text-sm">
            Competência ou emissão (AAAA-MM-DD)
            <input
              aria-label="Competência ou emissão (AAAA-MM-DD)"
              className="block w-full rounded-lg border bg-white p-2"
              disabled={a.ocupado}
              value={a.form.competencia}
              onChange={(e) => {
                const v = e.target.value
                a.set({ ...a.form, competencia: v })
              }}
            />
          </label>
          <label className="block text-sm">
            Vencimento (AAAA-MM-DD)
            <input
              aria-label="Vencimento (AAAA-MM-DD)"
              className="block w-full rounded-lg border bg-white p-2"
              disabled={a.ocupado}
              value={a.form.vencimento}
              onChange={(e) => {
                const v = e.target.value
                a.set({ ...a.form, vencimento: v })
              }}
            />
          </label>
          <button
            type="button"
            className="rounded-lg border bg-white px-3 py-2 text-sm font-medium"
            disabled={a.ocupado}
            onClick={() => a.salvar()}
          >
            Salvar lançamento
          </button>
          <button
            type="button"
            className="rounded-lg border bg-white px-3 py-2 text-sm font-medium"
            disabled={a.ocupado}
            onClick={() => {
              a.abrir(false)
              a.falha('')
            }}
          >
            Cancelar lançamento
          </button>
        </>
      )}
      {a.q.data?.itens.length === 0 && <p>Nenhum lançamento.</p>}
      {a.q.data?.itens.map((x) => (
        <section key={x.id} className="space-y-2 rounded-lg border bg-white p-3">
          <p>
            {x.descricao} · {reaisPessoais((x.centavos / 100).toFixed(2))}
          </p>
          <p>
            {categorias[x.categoria]} ·{' '}
            {x.obra_id
              ? (obras.find((o) => o.id === x.obra_id)?.nome ?? 'Obra indisponível')
              : 'Empresa inteira'}
          </p>
          <p>
            Competência · {x.competencia} · Vencimento · {x.vencimento}
          </p>
          <p>
            {situacao(x, hojeRecife())} {x.baixa}
          </p>
          {!x.baixa && !a.aberto && !a.alvo && (
            <button
              type="button"
              className="rounded-lg border bg-white px-3 py-2 text-sm font-medium"
              disabled={a.ocupado}
              onClick={() => {
                a.falha('')
                a.datar(hojeRecife())
                a.selecionar(x.id)
              }}
            >
              Registrar baixa
            </button>
          )}
          {a.alvo === x.id && (
            <>
              <label className="block text-sm">
                Data da baixa (AAAA-MM-DD)
                <input
                  aria-label="Data da baixa (AAAA-MM-DD)"
                  className="block w-full rounded-lg border bg-white p-2"
                  disabled={a.ocupado}
                  value={a.data}
                  onChange={(e) => {
                    const v = e.target.value
                    a.datar(v)
                  }}
                />
              </label>
              <button
                type="button"
                className="rounded-lg border bg-white px-3 py-2 text-sm font-medium"
                disabled={a.ocupado}
                onClick={() => a.salvar(x.id)}
              >
                Confirmar baixa
              </button>
              <button
                type="button"
                className="rounded-lg border bg-white px-3 py-2 text-sm font-medium"
                disabled={a.ocupado}
                onClick={() => {
                  a.selecionar('')
                  a.falha('')
                }}
              >
                Cancelar baixa
              </button>
            </>
          )}
        </section>
      ))}
    </section>
  )
}

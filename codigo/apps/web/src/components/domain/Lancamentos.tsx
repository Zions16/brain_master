import {
  categorias,
  hojeRecife,
  situacao,
  reaisPessoais,
  type ResumoObra,
} from '@brain-master/api-client'
import { useLancamentos } from '@/data/financeiro-api'

export function Lancamentos({ obras, escopo }: { obras: ResumoObra[]; escopo: string }) {
  const a = useLancamentos(escopo)
  const opcoes = [
    { valor: '', rotulo: 'Empresa inteira' },
    ...obras.map((o) => ({ valor: o.id, rotulo: o.nome })),
  ]
  return (
    <section className="space-y-3 rounded-xl border bg-slate-50 p-4 text-sm break-words">
      <p>Contas a pagar e receber</p>
      <p>
        Lançamentos manuais separados da folha. A baixa registra o valor integral e não movimenta
        dinheiro.
      </p>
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
      {a.q.data?.length === 0 && <p>Nenhum lançamento.</p>}
      {a.q.data?.map((x) => (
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

import { compararContrato, moeda, type BaseFinanceira } from '@brain-master/api-client'

export function PrevistoRealizado({
  dados,
  ate,
  obra,
}: {
  dados: BaseFinanceira
  ate: string
  obra: string
}) {
  const contratos = dados.contratos.filter(
    (c) => (!obra || c.obra_id === obra) && (!c.data_inicio || c.data_inicio <= ate)
  )
  return (
    <section className="space-y-3 border-t pt-3">
      <p>Previsto versus realizado por contrato</p>
      <p>
        Valor total dos itens contratados e boletins aprovados acumulados até{' '}
        {ate.split('-').reverse().join('/')}.
      </p>
      {!contratos.length && <p>Nenhum contrato vigente ou encerrado no recorte.</p>}
      {contratos.map((c) => {
        const x = compararContrato(c, ate)
        return (
          <section key={c.id} className="space-y-1 rounded-lg bg-slate-50 p-3">
            <p>
              {dados.obras.find((o) => o.id === c.obra_id)?.nome} · Contrato {c.numero}
            </p>
            <p>Previsto · {x.previsto === null ? 'Sem itens contratados' : moeda(x.previsto)}</p>
            <p>Realizado em boletins · {moeda(x.realizado)}</p>
            {x.saldo !== null && <p>Saldo contratual · {moeda(x.saldo)}</p>}
          </section>
        )
      })}
    </section>
  )
}

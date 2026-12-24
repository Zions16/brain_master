import { compararContrato, moeda, type BaseFinanceira } from '@brain-master/api-client'
import { Cartao, T } from '@/components/ui'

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
    <Cartao>
      <T>Previsto versus realizado por contrato</T>
      <T>
        Valor total dos itens contratados e boletins aprovados acumulados até{' '}
        {ate.split('-').reverse().join('/')}.
      </T>
      {!contratos.length && <T>Nenhum contrato vigente ou encerrado no recorte.</T>}
      {contratos.map((c) => {
        const x = compararContrato(c, ate)
        return (
          <Cartao key={c.id}>
            <T>
              {dados.obras.find((o) => o.id === c.obra_id)?.nome} · Contrato {c.numero}
            </T>
            <T>Previsto · {x.previsto === null ? 'Sem itens contratados' : moeda(x.previsto)}</T>
            <T>Realizado em boletins · {moeda(x.realizado)}</T>
            {x.saldo !== null && <T>Saldo contratual · {moeda(x.saldo)}</T>}
          </Cartao>
        )
      })}
    </Cartao>
  )
}

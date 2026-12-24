import { useState } from 'react'
import {
  rentabilidade,
  moeda,
  type BaseFinanceira,
  type periodoCaixa,
} from '@brain-master/api-client'

export function Rentabilidade({
  dados,
  p,
  obra,
}: {
  dados: BaseFinanceira
  p: ReturnType<typeof periodoCaixa>
  obra: string
}) {
  const [funcao, definir] = useState('')
  const atual = rentabilidade(dados, p.de, p.ate, obra)
  const anterior = rentabilidade(dados, p.anteriorDe, p.anteriorAte, obra)
  const equipe = Array.from(new Map([...atual, ...anterior].map((x) => [x.id, x])).values())
  const funcoes = Array.from(new Set(equipe.map((x) => x.funcao))).sort()
  const selecionada = funcoes.includes(funcao) ? funcao : (funcoes[0] ?? '')
  return (
    <section className="space-y-3 border-t pt-3">
      <p>Rentabilidade por funcionário</p>
      {funcoes.length === 0 ? (
        <p>Sem movimento nos períodos comparados.</p>
      ) : (
        <label className="grid gap-1">
          Função da equipe
          <select
            aria-label="Função da equipe"
            className="w-full rounded-md border p-2"
            value={selecionada}
            onChange={(e) => definir(e.target.value)}
          >
            {funcoes.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
      )}
      {equipe
        .filter((x) => x.funcao === selecionada)
        .map((x) => {
          const a = atual.find((y) => y.id === x.id),
            ant = anterior.find((y) => y.id === x.id)
          return (
            <section key={x.id} className="space-y-1 rounded-lg bg-slate-50 p-3">
              <p>
                {x.nome} · {x.funcao}
              </p>
              {a ? (
                <>
                  <p>
                    Produção · {moeda(a.receita)} · Custo incorrido · {moeda(a.custo)}
                  </p>
                  <p>Contribuição · {moeda(a.contribuicao)}</p>
                  <p>
                    Margem · {a.margem} · Retorno sobre custo · {a.retorno}
                  </p>
                  <p>
                    Custo por situação · Pago {moeda(a.realizado)} · Pendente {moeda(a.pendente)} ·
                    Em aberto {moeda(a.aberto)}
                  </p>
                  <p>Pago no período · {moeda(a.pago)}</p>
                </>
              ) : (
                <p>Sem movimento no período atual.</p>
              )}
              <p>
                Contribuição no período comparado ·{' '}
                {ant ? moeda(ant.contribuicao) : 'Sem movimento'}
              </p>
            </section>
          )
        })}
      <p>Encargos, benefícios e horas extras sem dados.</p>
    </section>
  )
}

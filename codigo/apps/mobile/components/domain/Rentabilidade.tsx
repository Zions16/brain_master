import { useState } from 'react'
import {
  rentabilidade,
  moeda,
  type BaseFinanceira,
  type periodoCaixa,
} from '@brain-master/api-client'
import { Cartao, T, Campo, Seletor } from '@/components/ui'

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
    <Cartao>
      <T>Rentabilidade por funcionário</T>
      {funcoes.length === 0 ? (
        <T>Sem movimento nos períodos comparados.</T>
      ) : (
        <Campo rotulo="Função da equipe">
          <Seletor
            titulo="Função da equipe"
            opcoes={funcoes.map((valor) => ({ valor, rotulo: valor }))}
            valor={selecionada}
            aoMudar={definir}
          />
        </Campo>
      )}
      {equipe
        .filter((x) => x.funcao === selecionada)
        .map((x) => {
          const a = atual.find((y) => y.id === x.id),
            ant = anterior.find((y) => y.id === x.id)
          return (
            <Cartao key={x.id}>
              <T>
                {x.nome} · {x.funcao}
              </T>
              {a ? (
                <>
                  <T>
                    Produção · {moeda(a.receita)} · Custo incorrido · {moeda(a.custo)}
                  </T>
                  <T>Contribuição · {moeda(a.contribuicao)}</T>
                  <T>
                    Margem · {a.margem} · Retorno sobre custo · {a.retorno}
                  </T>
                  <T>
                    Custo por situação · Pago {moeda(a.realizado)} · Pendente {moeda(a.pendente)} ·
                    Em aberto {moeda(a.aberto)}
                  </T>
                  <T>Pago no período · {moeda(a.pago)}</T>
                </>
              ) : (
                <T>Sem movimento no período atual.</T>
              )}
              <T>
                Contribuição no período comparado ·{' '}
                {ant ? moeda(ant.contribuicao) : 'Sem movimento'}
              </T>
            </Cartao>
          )
        })}
      <T>Encargos, benefícios e horas extras sem dados.</T>
    </Cartao>
  )
}

import { PrevistoRealizado } from './PrevistoRealizado'
import { Rentabilidade } from './Rentabilidade'
import { useState } from 'react'
import {
  periodoCaixa,
  inicioCaixa,
  hojeRecife,
  moeda,
  indicadores,
  janelasCaixa,
  type BaseFinanceira,
} from '@brain-master/api-client'
import { useLocalSearchParams, router } from 'expo-router'
import { Cartao, T, Campo, Entrada, Botao, Seletor } from '@/components/ui'
type Dados = BaseFinanceira
export function CompararCaixa({ dados }: { dados: Dados }) {
  const params = useLocalSearchParams()
  const ler = (k: string) => String(params[k] ?? '')
  const hoje = hojeRecife()
  const obra = dados.obras.find((o) => o.id === ler('obra'))?.id ?? ''
  const p = periodoCaixa(hoje, ler('caixaDe'), ler('caixaAte'), ler('caixaCmp') === 'ano')
  function aplicar(de: string, ate: string, anual: boolean, alvo = obra) {
    const f = { obra: alvo, caixaDe: de, caixaAte: ate, caixaCmp: anual ? 'ano' : 'anterior' }
    router.setParams(f)
  }
  return (
    <Painel
      key={[p.de, p.ate, p.anual].join(':')}
      obra={obra}
      dados={dados}
      p={p}
      aplicar={aplicar}
      hoje={hoje}
    />
  )
}
function Painel({
  obra,
  dados,
  p,
  aplicar,
  hoje,
}: {
  obra: string
  dados: Dados
  p: ReturnType<typeof periodoCaixa>
  aplicar: (de: string, ate: string, anual: boolean, alvo?: string) => void
  hoje: string
}) {
  const [de, setde] = useState(p.de),
    [ate, setate] = useState(p.ate)
  const [erro, avisar] = useState(false)
  const opcoes = [
    { valor: '', rotulo: 'Todas as obras' },
    ...dados.obras.map((o) => ({ valor: o.id, rotulo: o.nome })),
  ]
  const atual = indicadores(dados, p.de, p.ate, obra)
  const ant = indicadores(dados, p.anteriorDe, p.anteriorAte, obra)
  const br = (s: string) => s.split('-').reverse().join('/')
  function filtrar() {
    const v = periodoCaixa(hoje, de, ate, p.anual)
    if (v.de !== de || v.ate !== ate) {
      avisar(true)
      return
    }
    avisar(false)
    aplicar(de, ate, p.anual)
  }
  return (
    <Cartao>
      <T>Comparativo financeiro por período</T>
      <Campo rotulo="Filtrar por obra">
        <Seletor
          titulo="Filtrar por obra"
          opcoes={opcoes}
          valor={obra}
          aoMudar={(v) => aplicar(p.de, p.ate, p.anual, v)}
        />
      </Campo>
      {obra && (
        <T>
          Despesas gerais rateadas pela receita medida. Caixa e impostos incluem somente lançamentos
          vinculados à obra.
        </T>
      )}
      {janelasCaixa.map((j) => (
        <Botao
          key={j.valor}
          titulo={j.rotulo}
          onPress={() => aplicar(inicioCaixa(hoje, Number(j.valor)), hoje, p.anual)}
        />
      ))}
      <Campo rotulo="Início do caixa (AAAA-MM-DD)">
        <Entrada accessibilityLabel="Início do caixa" value={de} onChangeText={setde} />
      </Campo>
      <Campo rotulo="Fim do caixa (AAAA-MM-DD)">
        <Entrada accessibilityLabel="Fim do caixa" value={ate} onChangeText={setate} />
      </Campo>
      <Botao titulo={'Aplicar período'} onPress={filtrar} />
      <Botao
        titulo={p.anual ? 'Comparar com período anterior' : 'Comparar com ano anterior'}
        onPress={() => aplicar(p.de, p.ate, !p.anual)}
      />
      {erro && <T>Confira o início e o fim do período.</T>}
      {(
        [
          [p.de, p.ate, atual],
          [p.anteriorDe, p.anteriorAte, ant],
        ] as const
      ).map(([inicio, fim, x]) => (
        <Cartao key={inicio}>
          <T>
            {br(inicio)} a {br(fim)}
          </T>
          <T>Receita medida · {moeda(x.receita)}</T>
          <T>
            Faturado · {moeda(x.faturado)} · Folha pendente · {moeda(x.pendente)}
          </T>
          <T>
            Mão de obra · {moeda(x.mao)} · Materiais · {moeda(x.materiais)} · Outros ·{' '}
            {moeda(x.outros)}
          </T>
          <T>
            Custos diretos · {moeda(x.custos)} · Despesas indiretas · {moeda(x.indiretas)}
          </T>
          <T>
            Lucro bruto · {moeda(x.bruto)} · Margem · {x.margem}
          </T>
          <T>Antes dos impostos · {moeda(x.resultado)}</T>
          <T>
            {x.impostos === null
              ? 'Sem imposto informado no período'
              : 'Após impostos informados · ' + moeda(x.resultado - x.impostos)}
          </T>
          <T>
            Entradas · {moeda(x.entradas)} · Saídas manuais · {moeda(x.manual)}
          </T>
          <T>
            Folha · {moeda(x.salarios)} · Saldo · {moeda(x.saldo)}
          </T>
        </Cartao>
      ))}
      <T>Variação do saldo · {moeda(atual.saldo - ant.saldo)}</T>
      <PrevistoRealizado dados={dados} ate={p.ate} obra={obra} />
      <Rentabilidade dados={dados} p={p} obra={obra} />
    </Cartao>
  )
}

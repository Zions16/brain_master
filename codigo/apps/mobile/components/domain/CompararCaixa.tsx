import { useState } from 'react'
import {
  periodoCaixa,
  inicioCaixa,
  hojeRecife,
  moeda,
  movimentoCaixa,
  janelasCaixa,
  type LancamentoFinanceiro,
} from '@brain-master/api-client'
import { useLocalSearchParams, router } from 'expo-router'
import { Cartao, T, Campo, Entrada, Botao } from '@/components/ui'
type Dados = { itens: LancamentoFinanceiro[]; folha: { dia: string; centavos: string }[] }
export function CompararCaixa({ dados }: { dados: Dados }) {
  const params = useLocalSearchParams()
  const ler = (k: string) => String(params[k] ?? '')
  const hoje = hojeRecife()
  const p = periodoCaixa(hoje, ler('caixaDe'), ler('caixaAte'), ler('caixaCmp') === 'ano')
  function aplicar(de: string, ate: string, anual: boolean) {
    const f = { caixaDe: de, caixaAte: ate, caixaCmp: anual ? 'ano' : 'anterior' }
    router.setParams(f)
  }
  return (
    <Painel
      key={[p.de, p.ate, p.anual].join(':')}
      dados={dados}
      p={p}
      aplicar={aplicar}
      hoje={hoje}
    />
  )
}
function Painel({
  dados,
  p,
  aplicar,
  hoje,
}: {
  dados: Dados
  p: ReturnType<typeof periodoCaixa>
  aplicar: (de: string, ate: string, anual: boolean) => void
  hoje: string
}) {
  const [de, setde] = useState(p.de),
    [ate, setate] = useState(p.ate)
  const [erro, avisar] = useState(false)
  const atual = movimentoCaixa(dados.itens, dados.folha, p.de, p.ate)
  const ant = movimentoCaixa(dados.itens, dados.folha, p.anteriorDe, p.anteriorAte)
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
      <T>Comparativo de caixa por data de baixa</T>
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
          <T>
            Entradas · {moeda(x.entradas)} · Saídas manuais · {moeda(x.manual)}
          </T>
          <T>
            Folha · {moeda(x.salarios)} · Saldo · {moeda(x.saldo)}
          </T>
        </Cartao>
      ))}
      <T>Variação do saldo · {moeda(atual.saldo - ant.saldo)}</T>
    </Cartao>
  )
}

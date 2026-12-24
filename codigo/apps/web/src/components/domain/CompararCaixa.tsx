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
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
type Dados = BaseFinanceira
export function CompararCaixa({ dados }: { dados: Dados }) {
  const params = useSearchParams()
  const router = useRouter()
  const path = usePathname()
  const ler = (k: string) => params.get(k) ?? ''
  const hoje = hojeRecife()
  const obra = dados.obras.find((o) => o.id === ler('obra'))?.id ?? ''
  const p = periodoCaixa(hoje, ler('caixaDe'), ler('caixaAte'), ler('caixaCmp') === 'ano')
  function aplicar(de: string, ate: string, anual: boolean, alvo = obra) {
    const f = { obra: alvo, caixaDe: de, caixaAte: ate, caixaCmp: anual ? 'ano' : 'anterior' }
    const q = new URLSearchParams(params.toString())
    Object.entries(f).forEach(([k, v]) => q.set(k, v))
    router.replace(path + '?' + q.toString(), { scroll: false })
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
    <section className="space-y-3 rounded-xl border bg-white p-4">
      <p>Comparativo financeiro por período</p>
      <label className="grid gap-1">
        Filtrar por obra
        <select
          aria-label="Filtrar por obra"
          className="w-full rounded-md border p-2"
          value={obra}
          onChange={(e) => aplicar(p.de, p.ate, p.anual, e.target.value)}
        >
          {opcoes.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.rotulo}
            </option>
          ))}
        </select>
      </label>
      {obra && (
        <p>
          Despesas gerais rateadas pela receita medida. Caixa e impostos incluem somente lançamentos
          vinculados à obra.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {janelasCaixa.map((j) => (
          <button
            className="rounded-md border px-3 py-2"
            type="button"
            key={j.valor}
            onClick={() => aplicar(inicioCaixa(hoje, Number(j.valor)), hoje, p.anual)}
          >
            {j.rotulo}
          </button>
        ))}
      </div>
      <label className="grid gap-1">
        Início do caixa
        <input
          className="min-w-0 rounded-md border p-2"
          type="date"
          value={de}
          onChange={(e) => setde(e.target.value)}
        />
      </label>
      <label className="grid gap-1">
        Fim do caixa
        <input
          className="min-w-0 rounded-md border p-2"
          type="date"
          value={ate}
          onChange={(e) => setate(e.target.value)}
        />
      </label>
      <button type="button" className="rounded-md border bg-white px-3 py-2" onClick={filtrar}>
        {'Aplicar período'}
      </button>
      <button
        type="button"
        className="rounded-md border bg-white px-3 py-2"
        onClick={() => aplicar(p.de, p.ate, !p.anual)}
      >
        {p.anual ? 'Comparar com período anterior' : 'Comparar com ano anterior'}
      </button>
      {erro && <p>Confira o início e o fim do período.</p>}
      {(
        [
          [p.de, p.ate, atual],
          [p.anteriorDe, p.anteriorAte, ant],
        ] as const
      ).map(([inicio, fim, x]) => (
        <section key={inicio}>
          <p>
            {br(inicio)} a {br(fim)}
          </p>
          <p>Receita medida · {moeda(x.receita)}</p>
          <p>
            Faturado · {moeda(x.faturado)} · Folha pendente · {moeda(x.pendente)}
          </p>
          <p>
            Mão de obra · {moeda(x.mao)} · Materiais · {moeda(x.materiais)} · Outros ·{' '}
            {moeda(x.outros)}
          </p>
          <p>
            Custos diretos · {moeda(x.custos)} · Despesas indiretas · {moeda(x.indiretas)}
          </p>
          <p>
            Lucro bruto · {moeda(x.bruto)} · Margem · {x.margem}
          </p>
          <p>Antes dos impostos · {moeda(x.resultado)}</p>
          <p>
            {x.impostos === null
              ? 'Sem imposto informado no período'
              : 'Após impostos informados · ' + moeda(x.resultado - x.impostos)}
          </p>
          <p>
            Entradas · {moeda(x.entradas)} · Saídas manuais · {moeda(x.manual)}
          </p>
          <p>
            Folha · {moeda(x.salarios)} · Saldo · {moeda(x.saldo)}
          </p>
        </section>
      ))}
      <p>Variação do saldo · {moeda(atual.saldo - ant.saldo)}</p>
      <PrevistoRealizado dados={dados} ate={p.ate} obra={obra} />
      <Rentabilidade dados={dados} p={p} obra={obra} />
    </section>
  )
}

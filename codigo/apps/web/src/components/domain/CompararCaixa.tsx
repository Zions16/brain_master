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
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
type Dados = { itens: LancamentoFinanceiro[]; folha: { dia: string; centavos: string }[] }
export function CompararCaixa({ dados }: { dados: Dados }) {
  const params = useSearchParams()
  const router = useRouter()
  const path = usePathname()
  const ler = (k: string) => params.get(k) ?? ''
  const hoje = hojeRecife()
  const p = periodoCaixa(hoje, ler('caixaDe'), ler('caixaAte'), ler('caixaCmp') === 'ano')
  function aplicar(de: string, ate: string, anual: boolean) {
    const f = { caixaDe: de, caixaAte: ate, caixaCmp: anual ? 'ano' : 'anterior' }
    const q = new URLSearchParams(params.toString())
    Object.entries(f).forEach(([k, v]) => q.set(k, v))
    router.replace(path + '?' + q.toString(), { scroll: false })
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
    <section className="space-y-3 rounded-xl border bg-white p-4">
      <p>Comparativo de caixa por data de baixa</p>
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
          <p>
            Entradas · {moeda(x.entradas)} · Saídas manuais · {moeda(x.manual)}
          </p>
          <p>
            Folha · {moeda(x.salarios)} · Saldo · {moeda(x.saldo)}
          </p>
        </section>
      ))}
      <p>Variação do saldo · {moeda(atual.saldo - ant.saldo)}</p>
    </section>
  )
}

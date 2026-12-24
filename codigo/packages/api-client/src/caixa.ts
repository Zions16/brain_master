import type { LancamentoFinanceiro } from './obras'
export const janelasCaixa = [
  { valor: '1', rotulo: 'Mês atual' },
  { valor: '3', rotulo: 'Trimestre atual' },
  { valor: '6', rotulo: 'Semestre atual' },
  { valor: '12', rotulo: 'Ano atual' },
]
export function inicioCaixa(hoje: string, meses: number) {
  const mes = Number(hoje.slice(5, 7)) - 1
  return hoje.slice(0, 5) + String(mes - (mes % meses) + 1).padStart(2, '0') + '-01'
}
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const valido = (s: string) =>
  /^(20\d\d|2100)-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && iso(Date.parse(s)) === s
export function periodoCaixa(hoje: string, de: string, ate: string, anual: boolean) {
  if (!valido(de) || !valido(ate) || de > ate) {
    de = inicioCaixa(hoje, 3)
    ate = hoje
  }
  const anterior = (s: string) => {
    const ano = Number(s.slice(0, 4)) - 1
    return ano + (s.endsWith('-02-29') ? '-02-28' : s.slice(4))
  }
  const dias = Date.parse(ate) - Date.parse(de) + 86400000
  return {
    de,
    ate,
    anual,
    anteriorDe: anual ? anterior(de) : iso(Date.parse(de) - dias),
    anteriorAte: anual ? anterior(ate) : iso(Date.parse(de) - 86400000),
  }
}
export function movimentoCaixa(
  itens: LancamentoFinanceiro[],
  folha: { dia: string; centavos: string }[],
  de: string,
  ate: string
) {
  let entradas = BigInt(0),
    manual = BigInt(0),
    salarios = BigInt(0)
  const dentro = (dia: string) => dia >= de && dia <= ate
  for (const x of itens) {
    if (!x.baixa || !dentro(x.baixa)) continue
    if (x.categoria === 'fatura') entradas += BigInt(x.centavos)
    else manual += BigInt(x.centavos)
  }
  for (const p of folha) if (dentro(p.dia)) salarios += BigInt(p.centavos)
  return { entradas, manual, salarios, saldo: entradas - manual - salarios }
}

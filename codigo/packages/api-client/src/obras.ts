import type { ClienteApi } from './cliente'

export type ObraAvanco = { id: string; nome: string; status: string; avanco_fisico: number | null }
export function percentual(texto: string) {
  const n = texto.trim().replace(',', '.')
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(n) || Number(n) > 100)
    throw new Error('Informe de 0 a 100 com até duas casas decimais.')
  return Number(n)
}
export function criarObras(c: ClienteApi) {
  const base = '/api/v1/obras'
  return {
    listar: (vinculadas: boolean) => c.get<ObraAvanco[]>(base + (vinculadas ? '/minhas' : '')),
    atualizar: (id: string, texto: string) =>
      c.patch<ObraAvanco>(base + '/' + encodeURIComponent(id), {
        avanco_fisico: percentual(texto),
      }),
  }
}

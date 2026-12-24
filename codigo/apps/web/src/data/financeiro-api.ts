import { fonte } from './fonte'

export const consultarResumoFinanceiro = () => fonte.obras!.resumo()
import { useState, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  categorias,
  hojeRecife,
  valorEmCentavos,
  type LancamentoFinanceiro,
} from '@brain-master/api-client'
export function useLancamentos(escopo: string) {
  const api = fonte.obras!
  const q = useQuery({
    queryKey: ['lancamentos', escopo],
    queryFn: api.caixa,
    gcTime: 0,
    retry: false,
  })
  const vazio = {
    categoria: 'administrativa' as LancamentoFinanceiro['categoria'],
    descricao: '',
    valor: '',
    obra_id: '',
    competencia: hojeRecife(),
    vencimento: hojeRecife(),
  }
  const [form, set] = useState(vazio)
  const [aberto, abrir] = useState(false)
  const [alvo, selecionar] = useState('')
  const [data, datar] = useState(hojeRecife)
  const [erro, falha] = useState('')
  const [ocupado, ocupar] = useState(false)
  const trava = useRef(false)
  async function salvar(id?: string) {
    if (trava.current) return
    trava.current = true
    ocupar(true)
    falha('')
    try {
      if (id) await api.baixar(id, data)
      else {
        const { valor, obra_id, ...resto } = form
        if (!obra_id && !['administrativa', 'operacional', 'imposto'].includes(form.categoria))
          throw new Error('Selecione a obra.')
        await api.lancar({ ...resto, obra_id: obra_id || null, centavos: valorEmCentavos(valor) })
      }
      set(vazio)
      abrir(false)
      selecionar('')
      await q.refetch()
    } catch (e) {
      falha(e instanceof Error ? e.message : 'Falha ao salvar.')
    } finally {
      ocupar(false)
      trava.current = false
    }
  }
  return {
    form,
    set,
    aberto,
    abrir,
    alvo,
    selecionar,
    data,
    datar,
    erro,
    falha,
    ocupado,
    salvar,
    q,
    tipos: Object.entries(categorias).map(([valor, rotulo]) => ({ valor, rotulo })),
  }
}

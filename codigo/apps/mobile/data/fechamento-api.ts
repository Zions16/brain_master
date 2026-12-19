import { useState, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { fonte } from './fonte'
import type { FechamentoMensal } from '@brain-master/api-client'
export function useFechamento(aoFechar: () => void) {
  const [mes, trocar] = useState(new Date(Date.now() - 10800000).toISOString().slice(0, 7))
  const api = fonte.folha!
  const cache = useQueryClient()
  const trava = useRef(false)
  const previa = useMutation({ mutationFn: api.preparar })
  const fechar = useMutation({
    mutationFn: (dados: FechamentoMensal) => api.fechar(dados),
    onSuccess: async () => {
      previa.reset()
      aoFechar()
      await cache.invalidateQueries({ queryKey: ['historicoFolha'] })
    },
    onSettled: () => {
      trava.current = false
    },
  })
  function confirmar() {
    if (!previa.data?.previa.funcionarios.length || previa.data.mes !== mes || trava.current) return
    trava.current = true
    fechar.mutate(previa.data)
  }
  function mudar(v: string) {
    trocar(v)
    previa.reset()
    fechar.reset()
  }
  return {
    mes,
    mudar,
    ocupado: previa.isPending || fechar.isPending,
    consultar: () => {
      fechar.reset()
      previa.mutate(mes)
    },
    dados: previa.data?.previa,
    erro: previa.error || fechar.error,
    confirmar,
    lote: fechar.data?.lote_id,
  }
}

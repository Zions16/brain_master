import { useState, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { fonte } from './fonte'
import {
  type FechamentoPeriodo,
  type TipoFolha,
  periodosFolha,
  frequencias,
} from '@brain-master/api-client'
export function useFechamento(aoFechar: () => void) {
  const [mes, trocar] = useState(new Date(Date.now() - 10800000).toISOString().slice(0, 7))
  const [tipo, selecionar] = useState<TipoFolha>('quinzenal')
  const [escolha, escolher] = useState('')
  const periodos = periodosFolha(mes, tipo)
  const hoje = new Date(Date.now() - 10800000).toISOString().slice(0, 10)
  const inicio =
    escolha || (periodos.find((p) => p.valor <= hoje && hoje <= p.fim) ?? periodos[0]!).valor
  const api = fonte.folha!
  const cache = useQueryClient()
  const trava = useRef(false)
  const previa = useMutation({ mutationFn: api.preparar })
  const fechar = useMutation({
    mutationFn: (dados: FechamentoPeriodo) => api.fechar(dados),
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
    if (
      !previa.data?.previa.funcionarios.length ||
      previa.data.mes !== mes ||
      previa.data.tipo !== tipo ||
      previa.data.inicio !== inicio ||
      trava.current
    )
      return
    trava.current = true
    fechar.mutate(previa.data)
  }
  function mudar(v: string) {
    escolher('')
    trocar(v)
    previa.reset()
    fechar.reset()
  }
  return {
    mes,
    mudar,
    tipo,
    inicio,
    periodos,
    frequencias,
    mudarTipo: (v: string) => {
      mudar(mes)
      selecionar(v as TipoFolha)
    },
    mudarInicio: (v: string) => {
      mudar(mes)
      escolher(v)
    },
    ocupado: previa.isPending || fechar.isPending,
    consultar: () => {
      fechar.reset()
      previa.mutate({ mes, tipo, inicio })
    },
    dados: previa.data?.previa,
    erro: previa.error || fechar.error,
    confirmar,
    lote: fechar.data?.lote_id,
  }
}

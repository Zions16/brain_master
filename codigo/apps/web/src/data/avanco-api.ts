import { useState } from 'react'
import {
  camposObra,
  frequencias,
  type CadastroObra,
  type CampoObra,
} from '@brain-master/api-client'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { ObraAvanco } from '@brain-master/api-client'
import { fonte } from './fonte'
import { useAuthStore as useUsuario } from '@/store/auth'

export function useAvanco() {
  const u = useUsuario((s) => s.usuario)
  const gestor = u?.perfil === 'GESTOR'
  const vinculadas = u?.perfil === 'ENGENHEIRO' || u?.perfil === 'COMPRAS'
  const acesso = gestor || vinculadas || u?.perfil === 'FINANCEIRO'
  const queryKey = ['avanco', u?.empresa_id, u?.id, u?.perfil]
  const cache = useQueryClient()
  const obras = useQuery({
    queryKey,
    enabled: acesso,
    retry: false,
    gcTime: 0,
    queryFn: () => fonte.obras!.listar(vinculadas),
  })
  const salvar = useMutation({
    mutationFn: ({ id, valor }: { id: string; valor: string }) => fonte.obras!.atualizar(id, valor),
    onSuccess: async (obra) => {
      await cache.cancelQueries({ queryKey })
      cache.setQueryData<ObraAvanco[]>(queryKey, (lista) =>
        lista?.map((o) => (o.id === obra.id ? obra : o))
      )
    },
  })
  const [form, definir] = useState<CadastroObra>()
  const [alvo, selecionar] = useState('')
  const [detalhe, mostrar] = useState('')
  const campos = Object.keys(camposObra) as CampoObra[]
  const gravar = useMutation({
    mutationFn: async (d: CadastroObra) => {
      const anterior = obras.data?.find((o) => o.id === alvo)
      for (const k of campos)
        if (anterior?.[k] && !d[k]?.trim())
          throw new Error('Preencha ' + camposObra[k] + ' para atualizar.')
      return fonte.obras!.gravar(alvo, d)
    },
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey })
      definir(undefined)
    },
  })
  function iniciar(o?: ObraAvanco) {
    gravar.reset()
    selecionar(o?.id ?? '')
    definir(
      o
        ? {
            ...Object.fromEntries(campos.map((k) => [k, o[k] ?? ''])),
            periodicidade: o.periodicidade ?? '',
          }
        : { periodicidade: 'quinzenal' }
    )
  }
  return {
    catalogo: u?.perfil !== 'COMPRAS',
    gestor,
    acesso,
    obras,
    salvar,
    form,
    definir,
    alvo,
    detalhe,
    mostrar,
    campos,
    camposObra,
    gravar,
    iniciar,
    frequencias,
  }
}

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { ObraAvanco } from '@brain-master/api-client'
import { fonte } from './fonte'
import { useSessao as useUsuario } from '@/lib/sessao'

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
  return { gestor, acesso, obras, salvar }
}

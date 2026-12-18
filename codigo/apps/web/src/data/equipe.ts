import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fonte } from './fonte'
import { useAuthStore } from '@/store/auth'

export function useEquipe(id?: string) {
  const u = useAuthStore((s) => s.usuario)
  const gestor = u?.perfil === 'GESTOR'
  const acesso = gestor || u?.perfil === 'ENGENHEIRO'
  const api = fonte.equipe!
  const qc = useQueryClient()
  const chave = ['equipe', u?.empresa_id, u?.id, u?.perfil]
  const consulta = useQuery({
    queryKey: [...chave, id],
    enabled: !!api && acesso && (id !== 'novo' || gestor),
    retry: false,
    gcTime: 0,
    queryFn: async () => {
      if (!id) return { lista: await api.listar() }
      if (id === 'novo') return { lista: [] }
      const [pessoa, obras, historico] = await Promise.all([
        api.buscar(id),
        gestor ? api.obras() : [],
        gestor ? api.historico(id) : [],
      ])
      return { lista: [], pessoa, obras, historico }
    },
  })
  return {
    api,
    gestor,
    acesso: acesso && (id !== 'novo' || gestor),
    consulta,
    atualizar: () => qc.invalidateQueries({ queryKey: chave }),
  }
}

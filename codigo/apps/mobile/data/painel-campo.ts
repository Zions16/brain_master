import { useQuery } from '@tanstack/react-query'
import { useSessao } from '@/lib/sessao'
import { fonte } from './fonte'
export function useCampo() {
  const u = useSessao((s) => s.usuario)
  return useQuery({
    queryKey: ['campo', u?.empresa_id, u?.id, u?.perfil],
    enabled: u?.perfil === 'ENGENHEIRO',
    queryFn: fonte.obras!.painel,
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
  })
}

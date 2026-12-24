import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/auth'
import { fonte } from './fonte'
export function useCampo() {
  const u = useAuthStore((s) => s.usuario)
  return useQuery({
    queryKey: ['campo', u?.empresa_id, u?.id, u?.perfil],
    enabled: u?.perfil === 'ENGENHEIRO',
    queryFn: fonte.obras!.painel,
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
  })
}

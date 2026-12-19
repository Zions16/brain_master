import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fonte } from './fonte'
import { useAuthStore as useUsuario } from '@/store/auth'
export function usePessoal() {
  const u = useUsuario((s) => s.usuario)
  const atual = new Date(Date.now() - 10800000).toISOString().slice(0, 7)
  const [mes, trocar] = useState(atual)
  const consulta = useQuery({
    queryKey: ['pessoal', u?.empresa_id, u?.id, u?.perfil, mes],
    enabled: u?.perfil === 'FUNCIONARIO',
    queryFn: () => fonte.medicoes!.pessoal(mes),
    gcTime: 0,
    retry: false,
  })
  return { mes, trocar, consulta, atual }
}

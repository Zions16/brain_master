import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/store/auth'
import { fonte } from './fonte'
type Acao = 'aprovar' | 'rejeitar'
export function useFila() {
  const u = useAuthStore((s) => s.usuario)
  const gestor = u?.perfil === 'GESTOR'
  const api = fonte.medicoes!
  const cache = useQueryClient()
  const [id, escolher] = useState('')
  const [acao, definir] = useState<Acao>('aprovar')
  const [motivo, escrever] = useState('')
  const trava = useRef(false)
  const fila = useQuery({
    queryKey: ['fila', u?.empresa_id, u?.id, u?.perfil],
    queryFn: api.pendentes,
    enabled: gestor,
    retry: false,
    gcTime: 0,
  })
  const salvar = useMutation({
    mutationFn: (obra: string) => api.decidir(obra, id, acao, motivo),
    onSuccess: async () => {
      escolher('')
      await Promise.all([
        fila.refetch(),
        cache.invalidateQueries({ queryKey: ['medidas', u?.empresa_id] }),
        cache.invalidateQueries({ predicate: (q) => q.queryKey[1] === 'contarPendencias' }),
      ])
    },
    onSettled: () => {
      trava.current = false
    },
  })
  function abrir(item: string, op: Acao) {
    if (trava.current) return
    salvar.reset()
    escolher(item)
    definir(op)
    escrever('')
  }
  function confirmar() {
    const m = fila.data?.find((x) => x.id === id)
    if (!m || !gestor || trava.current) return
    trava.current = true
    salvar.mutate(m.obra.id)
  }
  return { gestor, fila, id, acao, motivo, escrever, abrir, confirmar, salvar }
}

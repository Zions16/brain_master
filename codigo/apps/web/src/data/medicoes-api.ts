import { useState, useRef } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { fonte } from './fonte'
import { useAuthStore as useUsuario } from '@/store/auth'
const vazio = { funcionario_id: '', servico_id: '', quantidade: '', observacao: '' }
export function useMedidas(inicial = '') {
  const u = useUsuario((s) => s.usuario)
  const engenheiro = u?.perfil === 'ENGENHEIRO'
  const registrar = engenheiro || u?.perfil === 'GESTOR'
  const acesso = registrar || u?.perfil === 'FINANCEIRO'
  const [escolha, escolher] = useState(inicial)
  const [campos, set] = useState({
    ...vazio,
    data: new Date(Date.now() - 10800000).toISOString().slice(0, 10),
  })
  const chave = ['medidas', u?.empresa_id, u?.id, u?.perfil]
  const op = { retry: false, gcTime: 0 }
  const obras = useQuery({
    ...op,
    queryKey: [...chave, 'obras'],
    enabled: acesso,
    queryFn: () => fonte.obras!.listar(engenheiro),
  })
  const obra =
    obras.data?.find((o) => o.id === escolha)?.id || (!escolha ? obras.data?.[0]?.id : '') || ''
  const api = fonte.medicoes!
  const lista = useQuery({
    ...op,
    queryKey: [...chave, obra, 'lista'],
    enabled: !!obra,
    queryFn: () => api.listar(obra),
  })
  const equipe = useQuery({
    ...op,
    queryKey: [...chave, obra, 'equipe'],
    enabled: !!obra && registrar,
    queryFn: () => api.equipe(obra),
  })
  const servicos = useQuery({
    ...op,
    queryKey: [...chave, obra, 'servicos'],
    enabled: !!obra && registrar,
    queryFn: () => fonte.servicos!.listar(obra),
  })
  const pessoas = equipe.data?.filter((p) => p.ativo) ?? []
  const itens = servicos.data?.filter((p) => p.ativo) ?? []
  const trava = useRef(false)
  const salvar = useMutation({
    mutationFn: () => api.registrar(obra, campos),
    onSuccess: async () => {
      set({ ...vazio, data: campos.data })
      await lista.refetch()
    },
    onSettled: () => {
      trava.current = false
    },
  })
  function enviar() {
    if (
      !registrar ||
      !obra ||
      trava.current ||
      !pessoas.some((p) => p.id === campos.funcionario_id) ||
      !itens.some((s) => s.id === campos.servico_id)
    )
      return
    trava.current = true
    salvar.mutate()
  }
  function trocar(id: string) {
    escolher(id)
    salvar.reset()
    set({ ...vazio, data: campos.data })
  }
  function campo(k: keyof typeof campos, v: string) {
    salvar.reset()
    set((c) => ({ ...c, [k]: v }))
  }
  const falha = [obras, lista, equipe, servicos].find((q) => q.error)
  const aviso =
    salvar.data?.status === 'pendente_aprovacao'
      ? 'Medição enviada para aprovação.'
      : 'Medição registrada.'
  return {
    acesso,
    registrar,
    obras,
    obra,
    lista,
    pessoas,
    itens,
    campos,
    campo,
    trocar,
    enviar,
    salvar,
    falha,
    aviso,
    carregando: [obras, equipe, servicos, lista].some((q) => q.isLoading),
  }
}

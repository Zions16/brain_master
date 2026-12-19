import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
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
  const cache = useQueryClient()
  const [id, abrir] = useState('')
  const [quantidade, alterar] = useState('')
  const [motivo, justificar] = useState('')
  const item = lista.data?.find((m) => m.id === id)
  const historico = useQuery({
    ...op,
    queryKey: ['historicoMedicao', ...chave, obra, id],
    enabled: registrar && !!item,
    queryFn: () => api.historico(obra, id),
  })
  const corrigir = useMutation({
    mutationFn: () => api.corrigir(obra, item!, quantidade, motivo),
    onSuccess: async (nova) => {
      await Promise.all([
        lista.refetch(),
        cache.invalidateQueries({ queryKey: ['campo', u?.empresa_id] }),
        cache.invalidateQueries({ queryKey: ['historicoMedicao', ...chave, obra] }),
        cache.invalidateQueries({ queryKey: ['fila', u?.empresa_id] }),
        cache.invalidateQueries({ predicate: (q) => q.queryKey[1] === 'contarPendencias' }),
      ])
      abrir(nova.id)
      alterar('')
      justificar('')
    },
  })
  function selecionar(proximo: string) {
    if (corrigir.isPending) return
    corrigir.reset()
    abrir(proximo)
    alterar('')
    justificar('')
  }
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
      await Promise.all([lista.refetch(), cache.invalidateQueries({ queryKey: ['campo', u?.empresa_id] })])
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
    if (corrigir.isPending) return
    selecionar('')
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
    id,
    selecionar,
    historico,
    quantidade,
    alterar,
    motivo,
    justificar,
    corrigir,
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

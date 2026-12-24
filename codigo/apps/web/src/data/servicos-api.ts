import { useState, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { RegistroServico, UnidadeServico } from '@brain-master/api-client'
import { fonte } from './fonte'
import { useAuthStore } from '@/store/auth'

export function useCatalogo(fixa?: string) {
  const u = useAuthStore((s) => s.usuario)
  const api = fonte.servicos!
  const gestor = u?.perfil === 'GESTOR'
  const financeiro = gestor || u?.perfil === 'FINANCEIRO'
  const acesso = financeiro || u?.perfil === 'ENGENHEIRO'
  const [escolha, escolher] = useState('')
  const [id, selecionar] = useState('')
  const [nome, setNome] = useState('')
  const [pagamento, setPagamento] = useState('')
  const [cobranca, setCobranca] = useState('')
  const [motivo, setMotivo] = useState('')
  const [unidade, setUnidade] = useState<UnidadeServico>('M2')
  const [tipo, setTipo] = useState<RegistroServico['tipo_cobranca']>('empreitada')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, ocupar] = useState(false)
  const trava = useRef(false)
  const chave = ['catalogo', u?.empresa_id, u?.id, u?.perfil]
  const opcoes = { retry: false, gcTime: 0 }
  const obras = useQuery({
    ...opcoes,
    queryKey: [...chave, 'obras'],
    enabled: acesso && !fixa,
    queryFn: () => api.obras(!financeiro),
  })
  const obra = fixa || escolha || obras.data?.[0]?.id || ''
  const lista = useQuery({
    ...opcoes,
    queryKey: [...chave, obra, 'lista'],
    enabled: acesso && !!obra,
    queryFn: () => api.listar(obra),
  })
  const item = lista.data?.find((s) => s.id === id)
  const historico = useQuery({
    ...opcoes,
    queryKey: [...chave, obra, 'historico', id],
    enabled: financeiro && !!item,
    queryFn: () => api.historico(obra, id),
  })
  function abrir(proximo: string) {
    selecionar(proximo)
    setNome('')
    setPagamento('')
    setCobranca('')
    setMotivo('')
    setErro('')
    setAviso('')
    setUnidade('M2')
    setTipo('empreitada')
  }
  async function salvar() {
    if (!gestor || !obra || trava.current) return
    trava.current = true
    ocupar(true)
    setErro('')
    setAviso('')
    try {
      if (id === 'novo') {
        if (nome.trim().length < 2) throw new Error('Informe o nome do serviço.')
        await api.cadastrar(obra, nome, unidade, tipo, pagamento, cobranca)
        abrir('')
        setAviso('Serviço cadastrado.')
      } else if (item) {
        await api.reajustar(obra, id, pagamento, cobranca, motivo)
        setPagamento('')
        setCobranca('')
        setMotivo('')
        setAviso('Preços salvos.')
        await historico.refetch()
      }
      await lista.refetch()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
    } finally {
      trava.current = false
      ocupar(false)
    }
  }
  return {
    acesso,
    gestor,
    financeiro,
    obras,
    obra,
    trocar: (v: string) => {
      escolher(v)
      abrir('')
    },
    lista,
    item,
    historico,
    id,
    abrir,
    nome,
    setNome,
    pagamento,
    setPagamento,
    cobranca,
    setCobranca,
    motivo,
    setMotivo,
    unidade,
    setUnidade,
    tipo,
    setTipo,
    erro,
    aviso,
    ocupado,
    salvar,
  }
}

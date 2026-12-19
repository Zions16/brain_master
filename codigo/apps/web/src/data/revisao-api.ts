import { useState, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  prepararRevisao,
  type AjusteFolha,
  type ResumoFolha,
  type RevisaoFolha,
} from '@brain-master/api-client'
import { fonte } from './fonte'
import { useAuthStore as useUsuario } from '@/store/auth'
const vazio: AjusteFolha = { desconto: '', adiantamento: '', motivo: '', conta_id: '' }
export function useRevisao(id: string) {
  const u = useUsuario((s) => s.usuario)
  const api = fonte.folha!
  const cache = useQueryClient()
  const chave = ['revisaoFolha', u?.empresa_id, u?.id, u?.perfil, id]
  const consulta = useQuery({
    queryKey: chave,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const [lote, contas, bancos] = await Promise.all([
        api.detalhe(id),
        api.contas(),
        api.instituicoes(),
      ])
      return { lote, contas, bancos }
    },
  })
  const [origem, escolher] = useState('')
  const [ajustes, definir] = useState<Record<string, AjusteFolha>>({})
  const [conferencia, guardar] = useState<{ revisao: RevisaoFolha; resumo: ResumoFolha }>()
  const [erro, falha] = useState('')
  const [ocupado, ocupar] = useState(false)
  const trava = useRef(false)
  const dados = consulta.data
  const aprovado = dados?.lote.aprovacao
  function contas(pessoa: string | null) {
    return (dados?.contas ?? [])
      .filter(
        (c) =>
          c.funcionario_id === pessoa &&
          (pessoa || !dados?.lote.banco_ispb || dados.lote.banco_ispb === c.banco_ispb)
      )
      .map((c) => ({
        valor: c.id,
        rotulo:
          (dados?.bancos.find((b) => b.ispb === c.banco_ispb)?.nome ?? c.banco_ispb) +
          ' · ' +
          c.tipo +
          ' · final ' +
          c.final_conta,
      }))
  }
  function atualizar(pessoa: string, campo: keyof AjusteFolha, valor: string) {
    if (trava.current || aprovado) return
    guardar(undefined)
    falha('')
    if (!pessoa) escolher(valor)
    else definir((ant) => ({ ...ant, [pessoa]: { ...(ant[pessoa] ?? vazio), [campo]: valor } }))
  }
  const [motivo, justificar] = useState('')
  const [reabrindo, reabrir] = useState(false)
  async function reverter() {
    if (!aprovado?.criado_em || trava.current) return
    if (motivo.trim().length < 10) {
      falha('Descreva a reversão com pelo menos 10 caracteres.')
      return
    }
    trava.current = true
    ocupar(true)
    falha('')
    try {
      await api.reverter(id, aprovado.criado_em, motivo.trim())
      definir({})
      escolher('')
      guardar(undefined)
      justificar('')
    } catch (e) {
      falha(e instanceof Error ? e.message : 'Falha ao reabrir.')
    } finally {
      reabrir(false)
      await consulta.refetch()
      ocupar(false)
      trava.current = false
    }
  }
  async function enviar(aprovar: boolean) {
    if (!dados || aprovado || trava.current || (aprovar && !conferencia)) return
    trava.current = true
    ocupar(true)
    falha('')
    try {
      if (aprovar && conferencia) {
        const resumo = await api.aprovar(id, conferencia.revisao, conferencia.resumo)
        cache.setQueryData(chave, {
          ...dados,
          lote: { ...dados.lote, aprovacao: { resumo, criado_em: '' } },
        })
        guardar(undefined)
        await consulta.refetch()
      } else {
        const revisao = prepararRevisao(dados.lote.previa, origem, ajustes)
        const resumo = await api.conferir(id, revisao)
        guardar({ revisao, resumo })
      }
    } catch (e) {
      guardar(undefined)
      if ((e as { statusCode?: number }).statusCode === 409) {
        await consulta.refetch()
        falha('O lote mudou. Confira novamente.')
      } else falha(e instanceof Error ? e.message : 'Falha ao processar a folha.')
    } finally {
      trava.current = false
      ocupar(false)
    }
  }
  return {
    motivo,
    justificar,
    reabrindo,
    reabrir,
    reverter,
    consulta,
    contas,
    origem,
    ajuste: (id: string) => ajustes[id] ?? vazio,
    atualizar,
    ocupado,
    erro,
    enviar,
    aprovado,
    resumo: aprovado?.resumo ?? conferencia?.resumo,
  }
}

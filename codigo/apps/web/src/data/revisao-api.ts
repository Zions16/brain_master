import { documentoFolha } from '@brain-master/api-client'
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
  const [cadastro, editarConta] = useState<{
    pessoa: string | null
    pix: string
    tipoPix: string
    busca: string
    banco_ispb: string
    agencia: string
    numero: string
    digito: string
    tipo: 'corrente' | 'poupanca'
  }>()
  const [erroConta, avisar] = useState('')
  function abrirConta(pessoa: string | null) {
    guardar(undefined)
    avisar('')
    editarConta({
      pessoa,
      pix: '',
      tipoPix: 'Sem Pix',
      busca: '',
      banco_ispb: (!pessoa && dados?.lote.banco_ispb) || '',
      agencia: '',
      numero: '',
      digito: '',
      tipo: 'corrente',
    })
  }
  const fixo = !cadastro?.pessoa && dados?.lote.banco_ispb
  const bancos = cadastro
    ? (dados?.bancos ?? [])
        .filter((b) => !fixo || b.ispb === fixo)
        .map((b) => ({
          valor: b.ispb,
          rotulo: [b.codigo, b.nome, b.ispb].filter(Boolean).join(' · '),
        }))
        .filter((b) => b.rotulo.toLowerCase().includes(cadastro.busca.trim().toLowerCase()))
    : []
  async function salvarConta() {
    if (!cadastro || trava.current || aprovado) return
    const { pessoa, banco_ispb, agencia, numero, digito, tipo } = cadastro
    if (
      !banco_ispb ||
      !/^\d{1,8}$/.test(agencia) ||
      !/^\d{4,20}$/.test(numero) ||
      !/^[0-9X]$/i.test(digito)
    )
      return avisar(
        'Selecione o banco e confira agência (1 a 8 números), conta (4 a 20 números) e dígito (número ou X).'
      )
    ocupar(true)
    trava.current = true
    try {
      const nova = await api.cadastrarConta({
        ...(cadastro.tipoPix === 'Sem Pix'
          ? {}
          : { pix: { tipo: cadastro.tipoPix, valor: cadastro.pix.trim() } }),
        funcionario_id: pessoa,
        banco_ispb,
        agencia,
        numero,
        digito: digito.toUpperCase(),
        tipo,
      })
      cache.setQueryData<typeof dados>(chave, (atual) =>
        atual
          ? { ...atual, contas: [...atual.contas.filter((c) => c.id !== nova.id), nova] }
          : atual
      )
      editarConta(undefined)
      trava.current = false
      atualizar(pessoa ?? '', 'conta_id', nova.id)
    } catch (e) {
      avisar(
        (e as { statusCode?: number }).statusCode === 409
          ? 'Conta ou chave Pix já cadastrada.'
          : 'Falha ao cadastrar a conta. Confira os dados e o formato da chave Pix.'
      )
    } finally {
      trava.current = false
      ocupar(false)
    }
  }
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
          c.final_conta +
          (c.pix_tipo ? ' · Pix ' + c.pix_tipo : '') +
          ' · ref. ' +
          c.id.slice(0, 8),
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
  async function emitir(pessoa?: string) {
    if (!aprovado || trava.current) return
    trava.current = true
    ocupar(true)
    falha('')
    try {
      const atual = await consulta.refetch({ throwOnError: true })
      if (!atual.data?.lote.aprovacao || atual.data.lote.aprovacao.criado_em !== aprovado.criado_em)
        throw new Error('A aprovação mudou. Confira o lote novamente.')
      const texto = documentoFolha(atual.data.lote, pessoa)
      const seguro = texto.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      const html =
        '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Brain Master · Folha</title><style>body{max-width:760px;margin:3rem auto;padding:0 2rem;color:#17293a;font:16px/1.6 system-ui}header{border-bottom:3px solid #008768;font-weight:700;letter-spacing:.12em}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}pre:first-line{font-size:1.5rem;font-weight:700}@media print{body{margin:0;padding:0}}</style><header>BRAIN MASTER</header><pre>' +
        seguro +
        '</pre></html>'
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = (pessoa ? 'demonstrativo-' : 'folha-') + id.slice(0, 8) + '.html'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    } catch (e) {
      falha(e instanceof Error ? e.message : 'Falha ao gerar documento.')
    } finally {
      trava.current = false
      ocupar(false)
    }
  }
  async function simular(retorno?: import('@brain-master/api-client').RetornoSimulado) {
    if (!aprovado || trava.current) return
    ocupar(true)
    trava.current = true
    falha('')
    try {
      await api.simular(id, aprovado.criado_em, retorno)
      await consulta.refetch({ throwOnError: true })
    } catch {
      falha(
        'Não foi possível atualizar a simulação. Reabra o lote e confira a aprovação e o retorno.'
      )
    } finally {
      ocupar(false)
      trava.current = false
    }
  }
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
    tiposPix: ['Sem Pix', 'CPF', 'CNPJ', 'Telefone', 'E-mail', 'Aleatória'].map((valor) => ({
      valor,
      rotulo: valor,
    })),
    cadastro,
    editarConta,
    abrirConta,
    fixo,
    bancos,
    salvarConta,
    erroConta,
    motivo,
    justificar,
    reabrindo,
    reabrir,
    simular,
    reverter,
    emitir,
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

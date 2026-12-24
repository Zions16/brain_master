import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { PerfilConvidavel } from '@brain-master/contracts'
import { fonte } from './fonte'
import { useAuthStore } from '@/store/auth'

export function useAcessos() {
  const u = useAuthStore((s) => s.usuario)
  const api = fonte.equipe?.acessos
  const gestor = u?.perfil === 'GESTOR'
  const consulta = useQuery({
    queryKey: ['acessos', u?.empresa_id, u?.id, u?.perfil],
    enabled: !!api && gestor,
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      if (!api || !gestor) throw new Error('Acesso restrito ao gestor.')
      const [usuarios, convites] = await Promise.all([api.usuarios(), api.convites()])
      return { usuarios, convites }
    },
  })
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [perfil, setPerfil] = useState<PerfilConvidavel>('FINANCEIRO')
  const [codigo, setCodigo] = useState<{ nome: string; codigo_acesso: string }>()
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const bloqueio = useRef(false)
  async function executar(acao: (a: NonNullable<typeof api>) => Promise<void>) {
    if (!api || !gestor || bloqueio.current || codigo) return
    bloqueio.current = true
    setOcupado(true)
    setErro('')
    setAviso('')
    try {
      await acao(api)
      await consulta.refetch()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível concluir.')
    } finally {
      bloqueio.current = false
      setOcupado(false)
    }
  }
  return {
    consulta,
    gestor,
    nome,
    setNome,
    email,
    setEmail,
    perfil,
    setPerfil,
    codigo,
    aviso,
    erro,
    ocupado,
    ocultar: () => setCodigo(undefined),
    criar: () =>
      executar(async (a) => {
        setCodigo(await a.engenheiro(nome))
        setNome('')
      }),
    convidar: () =>
      executar(async (a) => {
        await a.convidar(email, perfil)
        setEmail('')
        setAviso('Convite registrado. Consulte a situação na lista.')
      }),
    renovar: (id: string) => executar(async (a) => setCodigo(await a.renovar(id))),
    revogar: (id: string) =>
      executar(async (a) => {
        await a.revogar(id)
        setAviso('Código revogado e sessões encerradas.')
      }),
    cancelar: (id: string) =>
      executar(async (a) => {
        await a.cancelar(id)
        setAviso('Convite cancelado.')
      }),
  }
}

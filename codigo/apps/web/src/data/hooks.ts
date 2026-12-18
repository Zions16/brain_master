'use client'
// Hooks de dados (React Query). As páginas só conhecem estes hooks.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuthStore } from '@/store/auth'
import { repo } from './index'
import { fonte } from './fonte'

export function useHistoricoFolha(pagina: number, mes?: string) {
  const usuario = useAuthStore(s => s.usuario)
  const permitido = usuario?.perfil === 'GESTOR' || usuario?.perfil === 'FINANCEIRO'
  const folha = fonte.folha
  return useQuery({
    queryKey: ['historicoFolha', usuario?.empresa_id, usuario?.id, usuario?.perfil, pagina, mes],
    enabled: !!folha && permitido,
    queryFn: () => {
      if (!folha || !permitido) throw new Error('Acesso indisponível')
      return folha.historico(pagina, mes)
    },
    retry: false,
    gcTime: 0,
  })
}
import type { FiltroAnaliseFinanceira, FiltroRentabilidadeProducao } from '@brain-master/contracts'
import type { Periodicidade } from './types'

type Repo = typeof repo
type Args<K extends keyof Repo> = Repo[K] extends (...a: infer A) => unknown ? A : never
type Ret<K extends keyof Repo> = Repo[K] extends (...a: never[]) => Promise<infer R> ? R : never

/** Inclui o perfil na chave: trocar de perfil nunca reaproveita cache de outro perfil. */
function usePerfilKey() {
  const u = useAuthStore((s) => s.usuario)
  return `${u?.perfil ?? 'anon'}:${u?.id ?? ''}`
}

function useRepoQuery<K extends keyof Repo>(metodo: K, args: Args<K>, opts: { enabled?: boolean } = {}) {
  const perfil = usePerfilKey()
  const hidratado = useAuthStore((s) => s._hasHydrated)
  const logado = useAuthStore((s) => !!s.usuario)
  return useQuery<Ret<K>, Error>({
    queryKey: [perfil, metodo, ...args],
    queryFn: () => (repo[metodo] as (...a: Args<K>) => Promise<Ret<K>>)(...args),
    enabled: hidratado && logado && (opts.enabled ?? true),
    retry: false,
  })
}

export function useRepoMutation<K extends keyof Repo>(
  metodo: K,
  opts: { sucesso?: string | ((r: Ret<K>) => string); onSuccess?: (r: Ret<K>) => void } = {},
) {
  const qc = useQueryClient()
  return useMutation<Ret<K>, Error, Args<K>>({
    mutationFn: (args) => (repo[metodo] as (...a: Args<K>) => Promise<Ret<K>>)(...args),
    onSuccess: (r) => {
      qc.invalidateQueries()
      if (opts.sucesso) toast.success(typeof opts.sucesso === 'function' ? opts.sucesso(r) : opts.sucesso, { description: 'Simulação local. Nenhum dado foi enviado ao servidor.' })
      opts.onSuccess?.(r)
    },
    onError: (e) => {
      toast.error(e.message || 'Não foi possível concluir a ação.')
    },
  })
}

// ── Leitura ──────────────────────────────────────────────────────────────────
export const useEmpresa = () => useRepoQuery('getEmpresa', [])
export const useDashboard = () => useRepoQuery('getDashboard', [])
export const useObras = () => useRepoQuery('listObras', [])
export const useObra = (id: string) => useRepoQuery('getObra', [id])
export const useObraPainel = (id: string, enabled = true) => useRepoQuery('getObraPainel', [id], { enabled })
export const useUsuarios = () => useRepoQuery('listUsuarios', [])
export const useFuncionarios = (enabled = true) => useRepoQuery('listFuncionarios', [], { enabled })
export const useFuncionario = (id: string) => useRepoQuery('getFuncionario', [id], { enabled: !!id })
export const useServicos = (obraId?: string) => useRepoQuery('listServicos', [obraId])
export const useServico = (id: string) => useRepoQuery('getServico', [id])
export const useMedicoes = (filtro: { obra_id?: string; funcionario_id?: string } = {}, enabled = true) => useRepoQuery('listMedicoes', [filtro], { enabled })
export const useMedicao = (id: string) => useRepoQuery('getMedicao', [id])
export const useAprovacoes = () => useRepoQuery('listAprovacoes', [])
export const useFinanceiro = (p: Periodicidade) => useRepoQuery('getFinanceiro', [p])
export const useAnaliseFinanceira = (f: FiltroAnaliseFinanceira) => useRepoQuery('getAnaliseFinanceira', [f])
export const useRentabilidadeProducao = (f: FiltroRentabilidadeProducao, opts: { enabled?: boolean } = {}) => useRepoQuery('getRentabilidadeProducao', [f], opts)
export const useFolha = (inicio: string, fim: string) => useRepoQuery('getFolha', [inicio, fim])
export const usePagamentos = (filtro: { funcionario_id?: string } = {}, enabled = true) => useRepoQuery('listPagamentos', [filtro], { enabled })
export const usePreviewFechamento = (inicio: string, fim: string, obras: string[], enabled = true) => useRepoQuery('previewFechamento', [inicio, fim, obras], { enabled })
export const useFechamentos = () => useRepoQuery('listFechamentos', [])
export const useFechamento = (id: string) => useRepoQuery('getFechamento', [id])
export const useRelatorio = (f: { inicio: string; fim: string; obra_id?: string; funcionario_id?: string }) => useRepoQuery('getRelatorio', [f])
export const useAssinatura = () => useRepoQuery('getAssinatura', [])
export const useNotificacoes = () => useRepoQuery('listNotificacoes', [])
export function usePendencias() {
  const gestor = useAuthStore(s => s.usuario?.perfil === 'GESTOR')
  return useRepoQuery('contarPendencias', [], { enabled: gestor })
}
export const usePainelEngenheiro = () => useRepoQuery('getPainelEngenheiro', [])
export const useMateriais = () => useRepoQuery('getMateriais', [])

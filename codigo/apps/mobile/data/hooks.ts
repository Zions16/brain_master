// Hooks de dados (React Query). As telas só conhecem estes hooks.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Periodicidade } from '@brain-master/demo'
import { useSessao } from '@/lib/sessao'
import { toast } from '@/lib/toast'
import { repo } from './index'
import { fonte } from './fonte'

export function useHistoricoFolha(pagina: number, mes?: string) {
  const usuario = useSessao(s => s.usuario)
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

type Repo = typeof repo
type Args<K extends keyof Repo> = Repo[K] extends (...a: infer A) => unknown ? A : never
type Ret<K extends keyof Repo> = Repo[K] extends (...a: never[]) => Promise<infer R> ? R : never

function useRepoQuery<K extends keyof Repo>(metodo: K, args: Args<K>, opts: { enabled?: boolean } = {}) {
  const usuario = useSessao((s) => s.usuario)
  // o perfil entra na chave: trocar de perfil nunca reaproveita cache de outro perfil
  const chave = `${usuario?.perfil ?? 'anon'}:${usuario?.id ?? ''}`
  return useQuery<Ret<K>, Error>({
    queryKey: [chave, metodo, ...args],
    queryFn: () => (repo[metodo] as (...a: Args<K>) => Promise<Ret<K>>)(...args),
    enabled: !!usuario && (opts.enabled ?? true),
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
      if (opts.sucesso) toast.sucesso(typeof opts.sucesso === 'function' ? opts.sucesso(r) : opts.sucesso)
      opts.onSuccess?.(r)
    },
    onError: (e) => toast.erro(e.message || 'Não foi possível concluir a ação.'),
  })
}

// ── Leitura ──────────────────────────────────────────────────────────────────
export const useEmpresa = () => useRepoQuery('getEmpresa', [])
export const useDashboard = (enabled = true) => useRepoQuery('getDashboard', [], { enabled })
export const useObras = (enabled = true) => useRepoQuery('listObras', [], { enabled })
export const useObra = (id: string) => useRepoQuery('getObra', [id], { enabled: !!id })
export const useObraPainel = (id: string, enabled = true) => useRepoQuery('getObraPainel', [id], { enabled: !!id && enabled })
export const useUsuarios = () => useRepoQuery('listUsuarios', [])
export const useFuncionarios = (enabled = true) => useRepoQuery('listFuncionarios', [], { enabled })
export const useFuncionario = (id: string, enabled = true) => useRepoQuery('getFuncionario', [id], { enabled: !!id && enabled })
export const useServicos = (obraId?: string, enabled = true) => useRepoQuery('listServicos', [obraId], { enabled })
export const useServico = (id: string) => useRepoQuery('getServico', [id], { enabled: !!id })
export const useMedicoes = (filtro: { obra_id?: string; funcionario_id?: string } = {}, enabled = true) => useRepoQuery('listMedicoes', [filtro], { enabled })
export const useMedicao = (id: string) => useRepoQuery('getMedicao', [id], { enabled: !!id })
export const useAprovacoes = (enabled = true) => useRepoQuery('listAprovacoes', [], { enabled })
export const useFinanceiro = (p: Periodicidade, enabled = true) => useRepoQuery('getFinanceiro', [p], { enabled })
export const useFolha = (inicio: string, fim: string) => useRepoQuery('getFolha', [inicio, fim])
export const usePagamentos = (filtro: { funcionario_id?: string } = {}, enabled = true) => useRepoQuery('listPagamentos', [filtro], { enabled })
export const usePreviewFechamento = (inicio: string, fim: string, obras: string[], enabled = true) => useRepoQuery('previewFechamento', [inicio, fim, obras], { enabled })
export const useFechamentos = () => useRepoQuery('listFechamentos', [])
export const useFechamento = (id: string) => useRepoQuery('getFechamento', [id], { enabled: !!id })
export const useRelatorio = (f: { inicio: string; fim: string; obra_id?: string; funcionario_id?: string }) => useRepoQuery('getRelatorio', [f])
export const useAssinatura = () => useRepoQuery('getAssinatura', [])
export const useNotificacoes = () => useRepoQuery('listNotificacoes', [])
export function usePendencias() {
  const gestor = useSessao(s => s.usuario?.perfil === 'GESTOR')
  return useRepoQuery('contarPendencias', [], { enabled: gestor })
}
export const usePainelEngenheiro = (enabled = true) => useRepoQuery('getPainelEngenheiro', [], { enabled })
export const useMateriais = (enabled = true) => useRepoQuery('getMateriais', [], { enabled })

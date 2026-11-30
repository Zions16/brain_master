'use client'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import * as D from '@radix-ui/react-dialog'
import { Building2, CornerDownLeft, Ruler, Search, Users } from 'lucide-react'
import { useFuncionarios, useMedicoes, useObras } from '@/data/hooks'
import { NAV } from '@/lib/perfis'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'
import type { Perfil } from '@/data/types'

interface Resultado {
  id: string
  grupo: string
  titulo: string
  sub?: string
  href: string
  icon: React.ElementType
}

function normalizar(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Busca global (Ctrl/⌘ + K). Sem animação de abertura: é um atalho de uso frequente. */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const router = useRouter()
  const perfil = (useAuthStore((s) => s.usuario?.perfil) ?? 'GESTOR') as Perfil
  const podeEquipe = perfil !== 'COMPRAS' && perfil !== 'FUNCIONARIO'
  const { data: obras } = useObras()
  const { data: funcs } = useFuncionarios(open && podeEquipe)
  const { data: meds } = useMedicoes({}, open && perfil !== 'COMPRAS')
  const [q, setQ] = React.useState('')
  const [sel, setSel] = React.useState(0)

  const resultados = React.useMemo<Resultado[]>(() => {
    const t = normalizar(q.trim())
    const paginas: Resultado[] = NAV[perfil].flatMap((g) => g.itens).map((i) => ({ id: `p-${i.href}`, grupo: 'Páginas', titulo: i.label, href: i.href, icon: i.icon }))
    const lista: Resultado[] = [
      ...paginas,
      ...(obras ?? []).map((o) => ({ id: o.id, grupo: 'Obras', titulo: o.nome, sub: `${o.codigo} · ${o.cidade}`, href: `/obras/${o.id}`, icon: Building2 })),
      ...(funcs ?? []).map((f) => ({ id: f.id, grupo: 'Funcionários', titulo: f.nome, sub: f.funcao, href: `/funcionarios/${f.id}`, icon: Users })),
    ]
    if (!t) return lista.filter((r) => r.grupo === 'Páginas').slice(0, 8)
    const numero = t.replace(/^#/, '')
    const porNumero = /^\d{3,}$/.test(numero)
      ? (meds ?? []).filter((m) => String(m.numero).startsWith(numero)).slice(0, 5).map((m) => ({ id: m.id, grupo: 'Medições', titulo: `Medição #${m.numero}`, sub: `${m.funcionario_nome} · ${m.servico_nome}`, href: perfil === 'FUNCIONARIO' ? '/minha-producao/medicoes' : `/medicoes/${m.id}`, icon: Ruler }))
      : []
    return [...porNumero, ...lista.filter((r) => normalizar(`${r.titulo} ${r.sub ?? ''}`).includes(t))].slice(0, 12)
  }, [q, obras, funcs, meds, perfil])

  React.useEffect(() => setSel(0), [q])
  React.useEffect(() => {
    if (!open) setQ('')
  }, [open])

  function ir(r: Resultado) {
    onOpenChange(false)
    router.push(r.href)
  }

  const grupos = Array.from(new Set(resultados.map((r) => r.grupo)))

  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-zinc-950/40" />
        <D.Content className="fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-pop focus:outline-none">
          <D.Title className="sr-only">Buscar no Brain Master</D.Title>
          <D.Description className="sr-only">Busque obras, funcionários, medições pelo número ou páginas.</D.Description>
          <div className="flex items-center gap-3 border-b border-zinc-100 px-4">
            <Search size={18} className="text-zinc-500" aria-hidden />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setSel((s) => Math.min(s + 1, resultados.length - 1))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setSel((s) => Math.max(s - 1, 0))
                } else if (e.key === 'Enter' && resultados[sel]) {
                  ir(resultados[sel])
                }
              }}
              placeholder="Buscar obra, funcionário, medição (#1234) ou página"
              aria-label="Buscar"
              className="h-14 flex-1 bg-transparent text-[15px] text-zinc-900 placeholder:text-zinc-500 focus:outline-none"
            />
            <kbd className="rounded border border-zinc-200 px-1.5 py-0.5 text-[11px] font-medium text-zinc-500">Esc</kbd>
          </div>
          <div className="max-h-[50vh] overflow-y-auto p-2">
            {resultados.length === 0 && <p className="px-3 py-8 text-center text-sm text-zinc-500">Nada encontrado para “{q}”.</p>}
            {grupos.map((g) => (
              <div key={g} className="mb-1">
                <p className="px-3 pb-1 pt-2 text-xs font-semibold text-zinc-500">{g}</p>
                {resultados
                  .filter((r) => r.grupo === g)
                  .map((r) => {
                    const idx = resultados.indexOf(r)
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onMouseMove={() => setSel(idx)}
                        onClick={() => ir(r)}
                        className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left', idx === sel ? 'bg-zinc-100' : '')}
                      >
                        <r.icon size={16} className="shrink-0 text-zinc-500" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-zinc-900">{r.titulo}</span>
                          {r.sub && <span className="block truncate text-xs text-zinc-500">{r.sub}</span>}
                        </span>
                        {idx === sel && <CornerDownLeft size={14} className="text-zinc-500" aria-hidden />}
                      </button>
                    )
                  })}
              </div>
            ))}
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

'use client'
import { MODO_DEMONSTRACAO } from '@/data'
import { MedicoesApi } from '@/components/domain/MedicoesApi'
import Link from 'next/link'
import { ShieldCheck, Plus } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { MedicoesExplorer } from '@/components/domain/medicoes-lista'
import { useAuthStore } from '@/store/auth'

export default function MedicoesPage() {
  const u = useAuthStore(s => s.usuario)
  if (!MODO_DEMONSTRACAO) return <MedicoesApi key={u?.empresa_id+':'+u?.id+':'+u?.perfil} />
  return <Demo />
}

function Demo() {
  const perfil = useAuthStore((s) => s.usuario?.perfil)
  const podeCriar = perfil === 'GESTOR' || perfil === 'ENGENHEIRO'
  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Medições"
        description={perfil === 'ENGENHEIRO' ? 'Medições das obras vinculadas a você. As suas ficam pendentes até a aprovação do gestor.' : 'Produção registrada por funcionário e serviço. Só medições aprovadas entram no pagamento.'}
        actions={
          podeCriar && (
            <Button asChild variant="primary">
              <Link href="/medicoes/nova"><Plus size={16} aria-hidden /> Nova medição</Link>
            </Button>
          )
        }
      />
      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-[13px] leading-snug text-zinc-700 shadow-card">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden />
        <p>
          Medições nunca são apagadas. Uma correção mantém a original como <strong>corrigida</strong> e cria uma nova medição que a substitui, com o motivo registrado no histórico.{' '}
          <Link href="/medicoes/correcao-demonstracao" className="font-semibold text-brand-700 hover:underline">Ver demonstração da cadeia de versões</Link>
        </p>
      </div>
      <MedicoesExplorer />
    </div>
  )
}

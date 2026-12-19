'use client'
import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Building2, Check, HardHat, PartyPopper, Plus, Ruler, Trash2, Users, Wrench } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, InputAddon, Select } from '@/components/ui/form'
import { repo } from '@/data'
import { useUsuarios } from '@/data/hooks'
import type { UnidadeMedida } from '@/data/types'
import { addDays, hojeISO } from '@/lib/dates'
import { primeiroNome, UNIDADE_LABEL } from '@/lib/format'
import { FUNCOES } from '@/components/domain/funcionarios'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'

const PASSOS = [
  { titulo: 'Boas-vindas', icon: HardHat },
  { titulo: 'Primeira obra', icon: Building2 },
  { titulo: 'Equipe', icon: Users },
  { titulo: 'Serviços', icon: Wrench },
  { titulo: 'Primeira medição', icon: Ruler },
  { titulo: 'Pronto', icon: PartyPopper },
]

type LinhaFunc = { nome: string; funcao: string }
type LinhaServ = { nome: string; unidade: UnidadeMedida; preco: string }

export default function OnboardingPage() {
  const router = useRouter()
  const qc = useQueryClient()
  const nome = useAuthStore((s) => s.usuario?.nome ?? '')
  const { data: usuarios } = useUsuarios()
  const [passo, setPasso] = React.useState(0)
  const [salvando, setSalvando] = React.useState(false)
  const [obraId, setObraId] = React.useState<string | null>(null)
  const [obra, setObra] = React.useState({ nome: '', cliente: '', endereco: '', cidade: 'Recife, PE' })
  const [funcs, setFuncs] = React.useState<LinhaFunc[]>([{ nome: '', funcao: 'Pedreiro' }, { nome: '', funcao: 'Servente' }])
  const [servs, setServs] = React.useState<LinhaServ[]>([{ nome: 'Alvenaria de vedação', unidade: 'M2', preco: '28' }, { nome: 'Reboco interno', unidade: 'M2', preco: '18' }])
  const [erro, setErro] = React.useState('')
  const [salvos, setSalvos] = React.useState<number[]>([])

  async function avancar() {
    setErro('')
    try {
      setSalvando(true)
      if (passo === 1 && !obraId) {
        if (obra.nome.trim().length < 3 || !obra.cliente.trim() || !obra.endereco.trim()) {
          setErro('Preencha nome, cliente e endereço da obra.')
          return
        }
        const eng = (usuarios ?? []).find((u) => u.perfil === 'ENGENHEIRO')
        const o = await repo.salvarObra({ ...obra, tipo: 'Residencial multifamiliar', data_inicio: hojeISO(), data_prev_fim: addDays(hojeISO(), 300), valor_contrato: 1_000_000, periodicidade: 'quinzenal', responsavel_id: eng?.id ?? 'u-gestor' })
        setObraId(o.id)
      }
      if (passo === 2 && obraId && !salvos.includes(2)) {
        const validos = funcs.filter((f) => f.nome.trim().split(/\s+/).length >= 2)
        if (validos.length === 0) {
          setErro('Cadastre pelo menos um funcionário com nome e sobrenome.')
          return
        }
        for (const f of validos) await repo.salvarFuncionario({ nome: f.nome, funcao: f.funcao, telefone: '', obra_ids: [obraId], tipo_pagamento: 'POR_PRODUCAO' })
      }
      if (passo === 3 && obraId && !salvos.includes(3)) {
        const validos = servs.filter((s) => s.nome.trim().length >= 3 && Number(s.preco.replace(',', '.')) > 0)
        if (validos.length === 0) {
          setErro('Cadastre pelo menos um serviço com preço.')
          return
        }
        for (const s of validos) await repo.criarServico({ obra_id: obraId, nome: s.nome, categoria: 'Outros', unidade_medida: s.unidade, valor_pagamento: Number(s.preco.replace(',', '.')), valor_cobranca: 0, quantidade_prevista: 0 })
      }
      if (passo === 4) await repo.concluirOnboarding()
      qc.invalidateQueries()
      setSalvos((x) => [...x, passo])
      setPasso((p) => p + 1)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl animate-fade-in">
      <ol className="mb-6 grid grid-cols-6 gap-1.5" aria-label="Progresso da configuração">
        {PASSOS.map((p, i) => (
          <li key={p.titulo} className="min-w-0">
            <span className={cn('block h-1.5 rounded-full transition-colors duration-300', i <= passo ? 'bg-brand-500' : 'bg-zinc-200')} aria-hidden />
            <span className={cn('mt-2 hidden truncate text-xs font-medium sm:block', i === passo ? 'text-zinc-900' : 'text-zinc-500')} aria-current={i === passo ? 'step' : undefined}>{p.titulo}</span>
          </li>
        ))}
      </ol>

      <Card className="overflow-hidden">
        <div key={passo} className="animate-fade-up p-6 sm:p-8">
          {passo === 0 && (
            <div>
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500 text-zinc-950"><HardHat size={22} aria-hidden /></span>
              <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-zinc-900">Boas-vindas ao Brain Master, {primeiroNome(nome)}</h1>
              <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-zinc-600">Em quatro passos você deixa a primeira obra pronta para medir: cadastra a obra, a equipe, os serviços com o preço por unidade e registra a primeira medição.</p>
              <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {['Cada medição calcula o valor a pagar na hora', 'Correções nunca apagam o registro original', 'O fechamento gera a folha por produção', 'Cada perfil vê só o que precisa'].map((t) => (
                  <li key={t} className="flex gap-2.5 text-sm text-zinc-700"><Check size={16} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden />{t}</li>
                ))}
              </ul>
            </div>
          )}

          {passo === 1 && (
            <div>
              <h2 className="text-xl font-semibold text-zinc-900">Cadastre a primeira obra</h2>
              <p className="mt-1 text-sm text-zinc-600">Os demais dados (contrato, prazo, periodicidade) podem ser ajustados depois.</p>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Nome da obra" htmlFor="ob-nome" required className="sm:col-span-2"><Input id="ob-nome" value={obra.nome} onChange={(e) => setObra({ ...obra, nome: e.target.value })} placeholder="Ex.: Residencial Parque das Palmeiras" /></Field>
                <Field label="Cliente" htmlFor="ob-cli" required><Input id="ob-cli" value={obra.cliente} onChange={(e) => setObra({ ...obra, cliente: e.target.value })} /></Field>
                <Field label="Cidade" htmlFor="ob-cid"><Input id="ob-cid" value={obra.cidade} onChange={(e) => setObra({ ...obra, cidade: e.target.value })} /></Field>
                <Field label="Endereço" htmlFor="ob-end" required className="sm:col-span-2"><Input id="ob-end" value={obra.endereco} onChange={(e) => setObra({ ...obra, endereco: e.target.value })} /></Field>
              </div>
            </div>
          )}

          {passo === 2 && (
            <div>
              <h2 className="text-xl font-semibold text-zinc-900">Quem trabalha nessa obra?</h2>
              <p className="mt-1 text-sm text-zinc-600">Cada pessoa recebe um código para ver a própria produção no celular.</p>
              <ul className="mt-6 space-y-3">
                {funcs.map((f, i) => (
                  <li key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_180px_auto]">
                    <Input aria-label={`Nome do funcionário ${i + 1}`} value={f.nome} onChange={(e) => setFuncs(funcs.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} placeholder="Nome e sobrenome" />
                    <Select aria-label={`Função do funcionário ${i + 1}`} value={f.funcao} onChange={(e) => setFuncs(funcs.map((x, j) => (j === i ? { ...x, funcao: e.target.value } : x)))} className="hidden sm:block">
                      {FUNCOES.map((x) => <option key={x}>{x}</option>)}
                    </Select>
                    <Button variant="ghost" size="icon" aria-label="Remover linha" onClick={() => setFuncs(funcs.filter((_, j) => j !== i))} disabled={funcs.length === 1}><Trash2 size={16} /></Button>
                  </li>
                ))}
              </ul>
              <Button variant="ghost" size="sm" className="mt-3" onClick={() => setFuncs([...funcs, { nome: '', funcao: 'Pedreiro' }])}><Plus size={15} aria-hidden /> Adicionar pessoa</Button>
            </div>
          )}

          {passo === 3 && (
            <div>
              <h2 className="text-xl font-semibold text-zinc-900">Quais serviços serão medidos?</h2>
              <p className="mt-1 text-sm text-zinc-600">Informe o preço pago à equipe por unidade. É ele que calcula o valor de cada medição.</p>
              <ul className="mt-6 space-y-3">
                {servs.map((s, i) => (
                  <li key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_110px_140px_auto]">
                    <Input aria-label={`Serviço ${i + 1}`} value={s.nome} onChange={(e) => setServs(servs.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} placeholder="Nome do serviço" className="col-span-2 sm:col-span-1" />
                    <Select aria-label={`Unidade do serviço ${i + 1}`} value={s.unidade} onChange={(e) => setServs(servs.map((x, j) => (j === i ? { ...x, unidade: e.target.value as UnidadeMedida } : x)))}>
                      {(['M2', 'ML', 'M3', 'UN', 'KG'] as UnidadeMedida[]).map((u) => <option key={u} value={u}>{UNIDADE_LABEL[u]}</option>)}
                    </Select>
                    <InputAddon prefix="R$"><Input aria-label={`Preço do serviço ${i + 1}`} inputMode="decimal" value={s.preco} onChange={(e) => setServs(servs.map((x, j) => (j === i ? { ...x, preco: e.target.value } : x)))} className="num" /></InputAddon>
                    <Button variant="ghost" size="icon" aria-label="Remover linha" onClick={() => setServs(servs.filter((_, j) => j !== i))} disabled={servs.length === 1}><Trash2 size={16} /></Button>
                  </li>
                ))}
              </ul>
              <Button variant="ghost" size="sm" className="mt-3" onClick={() => setServs([...servs, { nome: '', unidade: 'M2', preco: '' }])}><Plus size={15} aria-hidden /> Adicionar serviço</Button>
            </div>
          )}

          {passo === 4 && (
            <div>
              <h2 className="text-xl font-semibold text-zinc-900">Como registrar a primeira medição</h2>
              <ol className="mt-6 space-y-4">
                {[
                  ['Escolha a obra, o funcionário e o serviço', 'A lista mostra só quem está vinculado à obra e os serviços ativos.'],
                  ['Informe a quantidade executada', 'O valor aparece na hora: quantidade × preço vigente do serviço.'],
                  ['Registre', 'Feita pelo gestor, a medição já entra aprovada. Feita pelo engenheiro, aguarda sua aprovação.'],
                ].map(([t, d], i) => (
                  <li key={t} className="flex gap-4">
                    <span className="num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-sm font-bold text-white">{i + 1}</span>
                    <span><span className="block text-sm font-semibold text-zinc-900">{t}</span><span className="block text-[13px] text-zinc-600">{d}</span></span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {passo === 5 && (
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><PartyPopper size={26} aria-hidden /></span>
              <h2 className="mt-5 font-display text-2xl font-bold text-zinc-900">Tudo pronto</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600">Sua obra, equipe e serviços estão cadastrados. Registre a primeira medição ou explore o painel.</p>
              <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
                <Button asChild variant="secondary"><Link href="/dashboard">Ir para o painel</Link></Button>
                <Button asChild variant="primary"><Link href={obraId ? `/medicoes/nova?obra=${obraId}` : '/medicoes/nova'}><Ruler size={16} aria-hidden /> Registrar primeira medição</Link></Button>
              </div>
            </div>
          )}

          {erro && <p className="mt-4 text-[13px] font-medium text-red-700" role="alert">{erro}</p>}
        </div>

        {passo < 5 && (
          <div className="flex items-center justify-between gap-3 border-t border-zinc-100 bg-zinc-50/60 px-6 py-4">
            {passo === 0 ? (
              <Button variant="ghost" onClick={() => { toast('Configuração inicial pulada', { description: 'Você pode refazer em Configurações.' }); router.push('/dashboard') }}>Pular por enquanto</Button>
            ) : (
              <Button variant="ghost" onClick={() => setPasso(passo - 1)} disabled={salvando}><ArrowLeft size={16} aria-hidden /> Voltar</Button>
            )}
            <Button variant="primary" loading={salvando} onClick={avancar}>
              {passo === 0 ? 'Começar' : passo === 4 ? 'Concluir' : 'Salvar e continuar'} <ArrowRight size={16} aria-hidden />
            </Button>
          </div>
        )}
      </Card>
      <p className="mt-4 text-center text-xs text-zinc-500">Demonstração: os cadastros ficam só neste navegador e somem ao restaurar os dados da demo.</p>
    </div>
  )
}

'use client'
import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Briefcase, ClipboardList, HardHat, KeyRound, ShoppingCart, Wallet } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/form'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { HOME_POR_PERFIL, PERFIL_DESCRICAO, PERFIL_LABEL, PERFIS, USUARIO_DEMO } from '@/lib/perfis'
import { entrarComoPerfil } from '@/lib/sessao-demo'
import { ErroSessao, entrarComCodigo, entrarComEmail } from '@/lib/sessao'
import { MODO_DEMONSTRACAO } from '@/data'
import { cn } from '@/lib/utils'
import type { Perfil } from '@/data/types'

const ICONE: Record<Perfil, React.ElementType> = {
  GESTOR: Briefcase,
  ENGENHEIRO: HardHat,
  FUNCIONARIO: ClipboardList,
  FINANCEIRO: Wallet,
  COMPRAS: ShoppingCart,
}

export default function LoginPage() {
  const router = useRouter()
  const qc = useQueryClient()
  const [email, setEmail] = React.useState('')
  const [senha, setSenha] = React.useState('')
  const [codigo, setCodigo] = React.useState('')
  const [erro, setErro] = React.useState('')
  const [carregando, setCarregando] = React.useState<string | null>(null)

  function entrar(perfil: Perfil, chave: string) {
    setCarregando(chave)
    qc.clear()
    setTimeout(() => {
      entrarComoPerfil(perfil)
      router.push(HOME_POR_PERFIL[perfil])
    }, 450)
  }

  async function entrarDeVerdade(chave: string, acao: () => Promise<Perfil>) {
    setCarregando(chave)
    qc.clear()
    try {
      const perfil = await acao()
      router.push(HOME_POR_PERFIL[perfil])
    } catch (e) {
      setErro(e instanceof ErroSessao ? e.message : 'Não foi possível entrar. Tente de novo.')
      setCarregando(null)
    }
  }

  function enviarEmail(e: React.FormEvent) {
    e.preventDefault()
    if (!email.includes('@') || senha.length < (MODO_DEMONSTRACAO ? 6 : 1)) {
      setErro(MODO_DEMONSTRACAO ? 'Informe um e-mail válido e uma senha com pelo menos 6 caracteres.' : 'Informe o e-mail e a senha.')
      return
    }
    setErro('')
    if (MODO_DEMONSTRACAO) return entrar('GESTOR', 'email')
    void entrarDeVerdade('email', () => entrarComEmail(email.trim(), senha))
  }

  function enviarCodigo(e: React.FormEvent) {
    e.preventDefault()
    const c = codigo.trim().toUpperCase()
    if (MODO_DEMONSTRACAO) {
      if (/^FUN-\d{5}$/.test(c)) return entrar('FUNCIONARIO', 'codigo')
      if (/^ENG-\d{5}$/.test(c)) return entrar('ENGENHEIRO', 'codigo')
      setErro('Código inválido. Use o formato FUN-12345 ou ENG-12345.')
      return
    }
    if (!/^(FUN|ENG)-[A-Z0-9]{8}$/.test(c)) {
      setErro('Código inválido. Use o formato FUN-XXXXXXXX ou ENG-XXXXXXXX.')
      return
    }
    setErro('')
    void entrarDeVerdade('codigo', () => entrarComCodigo(c))
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-[28px] font-bold tracking-tight text-zinc-900">Entrar</h1>
      <p className="mt-1.5 text-sm text-zinc-600">
        {MODO_DEMONSTRACAO ? 'Acesse a gestão das suas obras. Nesta demonstração, escolha um perfil abaixo.' : 'Acesse a gestão das suas obras.'}
      </p>

      {MODO_DEMONSTRACAO && (
      <div className="mt-6 rounded-xl border border-brand-200 bg-brand-50/60 p-4">
        <p className="text-sm font-semibold text-zinc-900">Explorar a demonstração</p>
        <p className="mt-0.5 text-[13px] leading-snug text-zinc-700">Nenhuma credencial é verificada nesta versão. Escolha um perfil para entrar com dados fictícios.</p>
        <div className="mt-3 grid grid-cols-1 gap-2">
          {PERFIS.map((p) => {
            const Icon = ICONE[p]
            return (
              <button
                key={p}
                type="button"
                onClick={() => entrar(p, p)}
                disabled={!!carregando}
                className={cn(
                  'group flex w-full min-w-0 items-center gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-left shadow-card transition-[border-color,transform] duration-150 hover:border-zinc-400 active:scale-[0.99] disabled:opacity-60',
                  p === 'GESTOR' && 'border-zinc-300',
                )}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700 group-hover:bg-brand-100 group-hover:text-brand-800">
                  <Icon size={16} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-zinc-900">
                    {PERFIL_LABEL[p]} <span className="font-normal text-zinc-500">· {USUARIO_DEMO[p].nome}</span>
                  </span>
                  <span className="block truncate text-xs text-zinc-500">{PERFIL_DESCRICAO[p]}</span>
                </span>
                <ArrowRight size={16} className="shrink-0 text-zinc-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-zinc-700" aria-hidden />
              </button>
            )
          })}
        </div>
      </div>

      )}

      {MODO_DEMONSTRACAO && (
        <div className="mt-7 flex items-center gap-3 text-xs font-medium text-zinc-500">
          <span className="h-px flex-1 bg-zinc-200" aria-hidden />
          ou simule o acesso com e-mail ou código
          <span className="h-px flex-1 bg-zinc-200" aria-hidden />
        </div>
      )}

      <Tabs defaultValue="email" className={MODO_DEMONSTRACAO ? 'mt-4' : 'mt-6'} onValueChange={() => setErro('')}>
        <TabsList>
          <TabsTrigger value="email">E-mail e senha</TabsTrigger>
          <TabsTrigger value="codigo">Código de campo</TabsTrigger>
        </TabsList>
        <TabsContent value="email">
          <form onSubmit={enviarEmail} noValidate className="space-y-4">
            <Field label="E-mail" htmlFor="email" required>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@construtora.com.br" />
            </Field>
            <Field label="Senha" htmlFor="senha" required>
              <Input id="senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
            </Field>
            {erro && <p className="text-[13px] font-medium text-red-700" role="alert">{erro}</p>}
            <Button type="submit" variant="dark" size="lg" className="w-full" loading={carregando === 'email'}>
              Entrar
            </Button>
            {!MODO_DEMONSTRACAO && (
              <p className="text-center text-sm">
                <Link href="/recuperar-senha" className="font-medium text-zinc-600 hover:text-zinc-900 hover:underline">
                  Esqueci minha senha
                </Link>
              </p>
            )}
          </form>
        </TabsContent>
        <TabsContent value="codigo">
          <form onSubmit={enviarCodigo} noValidate className="space-y-4">
            <Field
              label="Código de acesso"
              htmlFor="codigo"
              hint={MODO_DEMONSTRACAO ? 'Engenheiros e funcionários recebem o código do gestor. Ex.: FUN-31407 ou ENG-48213.' : 'Engenheiros e funcionários recebem o código do gestor. Ex.: FUN-K7M2Q9XA.'}
            >
              <Input id="codigo" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} placeholder={MODO_DEMONSTRACAO ? 'FUN-00000' : 'FUN-XXXXXXXX'} className="num uppercase tracking-wider" autoComplete="off" />
            </Field>
            {erro && <p className="text-[13px] font-medium text-red-700" role="alert">{erro}</p>}
            <Button type="submit" variant="dark" size="lg" className="w-full" loading={carregando === 'codigo'}>
              <KeyRound size={16} aria-hidden /> Entrar com código
            </Button>
          </form>
        </TabsContent>
      </Tabs>

      <p className="mt-6 text-center text-sm text-zinc-600">
        Ainda não tem conta?{' '}
        <Link href="/cadastro" className="font-semibold text-brand-700 hover:underline">
          Teste grátis por 14 dias
        </Link>
      </p>
    </AuthLayout>
  )
}

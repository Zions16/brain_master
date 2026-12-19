'use client'
import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/form'
import { ErroSessao, redefinirSenha } from '@/lib/sessao'

function senhaFraca(s: string) {
  return s.length < 10 || !/[A-Za-z]/.test(s) || !/[0-9]/.test(s)
}

function Formulario() {
  const router = useRouter()
  const token = useSearchParams().get('token') ?? ''
  const [senha, setSenha] = React.useState('')
  const [confirmacao, setConfirmacao] = React.useState('')
  const [erro, setErro] = React.useState('')
  const [carregando, setCarregando] = React.useState(false)
  const [pronto, setPronto] = React.useState(false)

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (senhaFraca(senha)) return setErro('Use pelo menos 10 caracteres, com letras e números.')
    if (senha !== confirmacao) return setErro('As senhas não conferem.')
    setErro('')
    setCarregando(true)
    try {
      await redefinirSenha(token, senha)
      setPronto(true)
      setTimeout(() => router.push('/login'), 1800)
    } catch (err) {
      setErro(err instanceof ErroSessao ? err.message : 'Não foi possível redefinir. Tente de novo.')
      setCarregando(false)
    }
  }

  if (!token) {
    return <p className="mt-6 text-sm text-zinc-700">Link incompleto. Abra o link do e-mail de novo ou <Link href="/recuperar-senha" className="font-semibold text-brand-700 hover:underline">peça um novo</Link>.</p>
  }
  if (pronto) {
    return <div className="mt-6 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-700" role="status">Senha alterada. Por segurança, todas as sessões abertas foram encerradas. Levando você ao login…</div>
  }
  return (
    <form onSubmit={enviar} noValidate className="mt-6 space-y-4">
      <Field label="Nova senha" htmlFor="senha" required hint="Mínimo de 10 caracteres, com letras e números.">
        <Input id="senha" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
      </Field>
      <Field label="Confirme a nova senha" htmlFor="confirmacao" required>
        <Input id="confirmacao" type="password" autoComplete="new-password" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
      </Field>
      {erro && <p className="text-[13px] font-medium text-red-700" role="alert">{erro}</p>}
      <Button type="submit" variant="dark" size="lg" className="w-full" loading={carregando}>
        Salvar nova senha
      </Button>
    </form>
  )
}

export default function RedefinirSenhaPage() {
  return (
    <AuthLayout>
      <h1 className="font-display text-[28px] font-bold tracking-tight text-zinc-900">Criar nova senha</h1>
      <React.Suspense fallback={null}>
        <Formulario />
      </React.Suspense>
    </AuthLayout>
  )
}

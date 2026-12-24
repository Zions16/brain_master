'use client'
import * as React from 'react'
import Link from 'next/link'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/form'
import { MODO_DEMONSTRACAO } from '@/data'
import { ErroSessao, recuperarSenha } from '@/lib/sessao'

export default function RecuperarSenhaPage() {
  const [email, setEmail] = React.useState('')
  const [erro, setErro] = React.useState('')
  const [mensagem, setMensagem] = React.useState('')
  const [carregando, setCarregando] = React.useState(false)

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErro('Informe um e-mail válido.')
    setErro('')
    setCarregando(true)
    try {
      setMensagem(await recuperarSenha(email.trim()))
    } catch (err) {
      setErro(err instanceof ErroSessao ? err.message : 'Não foi possível enviar. Tente de novo.')
    } finally {
      setCarregando(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-[28px] font-bold tracking-tight text-zinc-900">Recuperar senha</h1>
      {MODO_DEMONSTRACAO ? (
        <p className="mt-1.5 text-sm text-zinc-600">Na demonstração não há senha a recuperar: entre escolhendo um perfil.</p>
      ) : mensagem ? (
        <div className="mt-6 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm leading-relaxed text-zinc-700" role="status">
          {mensagem} O link vale por 30 minutos.
        </div>
      ) : (
        <>
          <p className="mt-1.5 text-sm text-zinc-600">Informe o e-mail da sua conta. Vamos enviar um link para você criar uma nova senha.</p>
          <form onSubmit={enviar} noValidate className="mt-6 space-y-4">
            <Field label="E-mail" htmlFor="email" required>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@construtora.com.br" />
            </Field>
            {erro && <p className="text-[13px] font-medium text-red-700" role="alert">{erro}</p>}
            <Button type="submit" variant="dark" size="lg" className="w-full" loading={carregando}>
              Enviar link
            </Button>
          </form>
        </>
      )}
      <p className="mt-6 text-center text-sm text-zinc-600">
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">Voltar para o login</Link>
      </p>
    </AuthLayout>
  )
}

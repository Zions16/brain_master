'use client'
import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/form'
import { HOME_POR_PERFIL, PERFIL_LABEL } from '@/lib/perfis'
import { ErroSessao, aceitarConvite, consultarConvite } from '@/lib/sessao'
import type { Perfil } from '@/data/types'

type Previa = Awaited<ReturnType<typeof consultarConvite>>

function Aceite() {
  const router = useRouter()
  const token = useSearchParams().get('token') ?? ''
  const [previa, setPrevia] = React.useState<Previa | null>(null)
  const [erroConvite, setErroConvite] = React.useState('')
  const [nome, setNome] = React.useState('')
  const [senha, setSenha] = React.useState('')
  const [erro, setErro] = React.useState('')
  const [carregando, setCarregando] = React.useState(false)

  React.useEffect(() => {
    if (!token) return setErroConvite('Link de convite incompleto.')
    consultarConvite(token)
      .then((p) => {
        setPrevia(p)
        setNome(p.nome ?? '')
      })
      .catch((e) => setErroConvite(e instanceof ErroSessao ? e.message : 'Convite indisponível.'))
  }, [token])

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (nome.trim().length < 2) return setErro('Informe o seu nome.')
    if (senha.length < 10 || !/[A-Za-z]/.test(senha) || !/[0-9]/.test(senha)) return setErro('Use pelo menos 10 caracteres, com letras e números.')
    setErro('')
    setCarregando(true)
    try {
      const perfil = await aceitarConvite({ token, nome: nome.trim(), senha })
      router.push(HOME_POR_PERFIL[perfil])
    } catch (err) {
      setErro(err instanceof ErroSessao ? err.message : 'Não foi possível aceitar o convite.')
      setCarregando(false)
    }
  }

  if (erroConvite) {
    return (
      <p className="mt-6 text-sm text-zinc-700" role="alert">
        {erroConvite} <Link href="/login" className="font-semibold text-brand-700 hover:underline">Ir para o login</Link>
      </p>
    )
  }
  if (!previa) return <p className="mt-6 text-sm text-zinc-500">Carregando o convite…</p>

  return (
    <>
      <p className="mt-1.5 text-sm text-zinc-600">
        Você foi convidado para <strong className="text-zinc-900">{previa.empresa}</strong> como{' '}
        <strong className="text-zinc-900">{PERFIL_LABEL[previa.perfil as Perfil] ?? previa.perfil}</strong>.
      </p>
      <form onSubmit={enviar} noValidate className="mt-6 space-y-4">
        <Field label="E-mail" htmlFor="email">
          <Input id="email" type="email" value={previa.email} readOnly disabled />
        </Field>
        <Field label="Seu nome" htmlFor="nome" required>
          <Input id="nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
        </Field>
        <Field label="Crie uma senha" htmlFor="senha" required hint="Mínimo de 10 caracteres, com letras e números.">
          <Input id="senha" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </Field>
        {erro && <p className="text-[13px] font-medium text-red-700" role="alert">{erro}</p>}
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={carregando}>
          Aceitar convite e entrar
        </Button>
      </form>
    </>
  )
}

export default function ConvitePage() {
  return (
    <AuthLayout>
      <h1 className="font-display text-[28px] font-bold tracking-tight text-zinc-900">Aceitar convite</h1>
      <React.Suspense fallback={null}>
        <Aceite />
      </React.Suspense>
    </AuthLayout>
  )
}

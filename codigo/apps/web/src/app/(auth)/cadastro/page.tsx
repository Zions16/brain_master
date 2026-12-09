'use client'
import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/form'
import { entrarComoPerfil } from '@/lib/sessao-demo'
import { ErroSessao, cadastrar } from '@/lib/sessao'
import { MODO_DEMONSTRACAO } from '@/data'

export default function CadastroPage() {
  const router = useRouter()
  const qc = useQueryClient()
  const [f, setF] = React.useState({ empresa: '', nome: '', email: '', senha: '' })
  const [tentou, setTentou] = React.useState(false)
  const [carregando, setCarregando] = React.useState(false)
  const [erroApi, setErroApi] = React.useState('')
  const erros = {
    empresa: f.empresa.trim().length < 2 ? 'Informe o nome da empresa.' : '',
    nome: f.nome.trim().split(' ').length < 2 ? 'Informe nome e sobrenome.' : '',
    email: !/^\S+@\S+\.\S+$/.test(f.email) ? 'Informe um e-mail válido.' : '',
    senha: MODO_DEMONSTRACAO
      ? f.senha.length < 8 ? 'A senha precisa ter pelo menos 8 caracteres.' : ''
      : f.senha.length < 10 || !/[A-Za-z]/.test(f.senha) || !/[0-9]/.test(f.senha)
        ? 'Use pelo menos 10 caracteres, com letras e números.'
        : '',
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    setTentou(true)
    if (Object.values(erros).some(Boolean)) return
    setCarregando(true)
    setErroApi('')
    qc.clear()
    if (MODO_DEMONSTRACAO) {
      setTimeout(() => {
        entrarComoPerfil('GESTOR', { id: 'u-gestor', nome: f.nome.trim() })
        router.push('/onboarding')
      }, 600)
      return
    }
    cadastrar({ nome_empresa: f.empresa.trim(), nome_gestor: f.nome.trim(), email: f.email.trim(), senha: f.senha })
      .then(() => router.push('/onboarding'))
      .catch((err) => {
        setErroApi(err instanceof ErroSessao ? err.message : 'Não foi possível criar a conta. Tente de novo.')
        setCarregando(false)
      })
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-[28px] font-bold tracking-tight text-zinc-900">Crie sua conta</h1>
      <p className="mt-1.5 text-sm text-zinc-600">14 dias grátis, sem cartão de crédito.</p>
      <form onSubmit={enviar} noValidate className="mt-6 space-y-4">
        <Field label="Nome da empresa" htmlFor="empresa" required error={tentou ? erros.empresa || undefined : undefined}>
          <Input id="empresa" value={f.empresa} onChange={set('empresa')} placeholder="Construtora ou empreiteira" aria-invalid={tentou && !!erros.empresa} />
        </Field>
        <Field label="Seu nome" htmlFor="nome" required error={tentou ? erros.nome || undefined : undefined}>
          <Input id="nome" autoComplete="name" value={f.nome} onChange={set('nome')} aria-invalid={tentou && !!erros.nome} />
        </Field>
        <Field label="E-mail" htmlFor="email" required error={tentou ? erros.email || undefined : undefined}>
          <Input id="email" type="email" autoComplete="email" value={f.email} onChange={set('email')} aria-invalid={tentou && !!erros.email} />
        </Field>
        <Field label="Senha" htmlFor="senha" required error={tentou ? erros.senha || undefined : undefined} hint={MODO_DEMONSTRACAO ? 'Mínimo de 8 caracteres.' : 'Mínimo de 10 caracteres, com letras e números.'}>
          <Input id="senha" type="password" autoComplete="new-password" value={f.senha} onChange={set('senha')} aria-invalid={tentou && !!erros.senha} />
        </Field>
        {erroApi && (
          <p className="text-[13px] font-medium text-red-700" role="alert">
            {erroApi}
          </p>
        )}
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={carregando}>
          Começar teste grátis
        </Button>
        <p className="text-center text-xs leading-relaxed text-zinc-500">Demonstração: nenhuma conta é criada e nenhum dado é enviado. Você entra como gestor numa empresa fictícia.</p>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-600">
        Já tem conta?{' '}
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          Entrar
        </Link>
      </p>
    </AuthLayout>
  )
}

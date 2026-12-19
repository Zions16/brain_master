'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

// O painel individual da obra passou a ser a própria página da obra (/obras/[id]).
// A rota antiga é mantida como redirecionamento para não quebrar links salvos.
export default function ObraDashboardRedirect({ params }: { params: { id: string } }) {
  const router = useRouter()
  useEffect(() => {
    router.replace(`/obras/${params.id}`)
  }, [router, params.id])
  return null
}

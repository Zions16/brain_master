'use client'
import { MedicoesExplorer } from '@/components/domain/medicoes-lista'

export default function ObraMedicoesPage({ params }: { params: { id: string } }) {
  return <MedicoesExplorer obraId={params.id} />
}

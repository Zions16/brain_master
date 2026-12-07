import { Redirect } from 'expo-router'
import { useSessao } from '@/lib/sessao'

export default function Entrada() {
  const usuario = useSessao((s) => s.usuario)
  return <Redirect href={usuario ? '/inicio' : '/login'} />
}

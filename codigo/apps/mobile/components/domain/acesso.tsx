import * as React from 'react'
import { router } from 'expo-router'
import { PERFIL_LABEL } from '@brain-master/demo'
import { useSessao } from '@/lib/sessao'
import { pode, type Area } from '@/lib/perfis'
import { Botao, Tela, Vazio } from '@/components/ui'

/** Mostra a tela só para os perfis da área. É interface, não segurança (a API decide). */
export function Restrito({ area, children }: { area: Area; children: React.ReactNode }) {
  const perfil = useSessao((s) => s.usuario?.perfil)
  if (pode(perfil, area)) return <>{children}</>
  return (
    <Tela>
      <Vazio
        icone="lock"
        titulo={`O perfil ${perfil ? PERFIL_LABEL[perfil] : ''} não acessa esta área`}
        descricao="Cada perfil vê apenas as telas pertinentes. No produto, essa restrição também é aplicada pela API."
        acao={<Botao titulo="Ir para o início" variante="escuro" onPress={() => router.replace('/inicio')} />}
      />
    </Tela>
  )
}

export function usePerfil() {
  return useSessao((s) => s.usuario?.perfil) ?? 'GESTOR'
}

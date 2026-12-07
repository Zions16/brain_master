// Sessão do app.
//
// MODO DEMONSTRAÇÃO: escolher um perfil não é autenticação. Nenhuma credencial
// é verificada e nada é enviado a servidor. Na Entrega 2 o login real grava o
// JWT no armazenamento seguro do aparelho (lib/token-seguro.ts), nunca aqui.
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { USUARIO_DEMO, type Perfil } from '@brain-master/demo'

export interface UsuarioSessao {
  id: string
  nome: string
  perfil: Perfil
  empresa_id: string
}

interface EstadoSessao {
  usuario: UsuarioSessao | null
  hidratado: boolean
  entrarComoPerfil: (perfil: Perfil) => void
  sair: () => void
}

const EMPRESA_DEMO = 'emp-vale-norte'

export const useSessao = create<EstadoSessao>()(
  persist(
    (set) => ({
      usuario: null,
      hidratado: false,
      entrarComoPerfil: (perfil) => {
        const u = USUARIO_DEMO[perfil]
        set({ usuario: { id: u.id, nome: u.nome, perfil, empresa_id: EMPRESA_DEMO } })
      },
      sair: () => set({ usuario: null }),
    }),
    {
      name: 'bm-sessao-demo',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ usuario: s.usuario }),
      onRehydrateStorage: () => () => {
        useSessao.setState({ hidratado: true })
      },
    },
  ),
)

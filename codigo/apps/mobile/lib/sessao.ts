// Sessão do app.
//
// demo — escolher um perfil não é autenticação: nada é verificado nem enviado.
//        O usuário escolhido fica no AsyncStorage (só dados fictícios).
// api  — a sessão é real (data/fonte.api.ts): refresh no SecureStore, access em
//        memória. Aqui fica SÓ o perfil público em memória, sem persistir.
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
  /** modo api: perfil vindo do servidor (ou null para sair) */
  definirUsuario: (usuario: UsuarioSessao | null) => void
  sair: () => void
}

const MODO_API = process.env.EXPO_PUBLIC_DATA_MODE === 'api'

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
      definirUsuario: (usuario) => set({ usuario }),
      sair: () => set({ usuario: null }),
    }),
    {
      name: MODO_API ? 'bm-sessao-api' : 'bm-sessao-demo',
      storage: createJSONStorage(() => AsyncStorage),
      // modo api: nada é persistido aqui (a sessão volta pelo refresh do SecureStore)
      partialize: (s) => (MODO_API ? {} : { usuario: s.usuario }),
      onRehydrateStorage: () => () => {
        useSessao.setState({ hidratado: true })
      },
    },
  ),
)

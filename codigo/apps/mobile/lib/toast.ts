// Avisos curtos no topo da tela, com vibração leve.
import { create } from 'zustand'
import * as Haptics from 'expo-haptics'

export type TipoToast = 'sucesso' | 'erro' | 'info'

export interface Toast {
  id: number
  tipo: TipoToast
  titulo: string
  descricao?: string
}

interface EstadoToast {
  atual: Toast | null
  mostrar: (t: Omit<Toast, 'id'>) => void
  fechar: () => void
}

export const useToast = create<EstadoToast>((set) => ({
  atual: null,
  mostrar: (t) => set({ atual: { ...t, id: Date.now() } }),
  fechar: () => set({ atual: null }),
}))

export const SIMULACAO = 'Simulação local. Nenhum dado foi enviado ao servidor.'

export const toast = {
  sucesso(titulo: string, descricao: string = SIMULACAO) {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    useToast.getState().mostrar({ tipo: 'sucesso', titulo, descricao })
  },
  erro(titulo: string, descricao?: string) {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {})
    useToast.getState().mostrar({ tipo: 'erro', titulo, descricao })
  },
  info(titulo: string, descricao?: string) {
    useToast.getState().mostrar({ tipo: 'info', titulo, descricao })
  },
}

export function toque() {
  Haptics.selectionAsync().catch(() => {})
}

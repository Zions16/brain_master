// Refresh token da sessão real (modo api), no Keychain (iOS) / Keystore
// (Android) via expo-secure-store — nunca no AsyncStorage. O access token fica
// só em memória (@brain-master/api-client). No modo demonstração este módulo
// não é usado.
import * as SecureStore from 'expo-secure-store'
import type { ArmazenamentoSessao } from '@brain-master/api-client'

const CHAVE = 'bm-refresh-token'

export const armazenamentoSeguro: ArmazenamentoSessao = {
  lerRefresh: () => SecureStore.getItemAsync(CHAVE),
  gravarRefresh: (token) => SecureStore.setItemAsync(CHAVE, token, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
  apagarRefresh: () => SecureStore.deleteItemAsync(CHAVE),
}

// Armazenamento do JWT para a Entrega 2 (login real).
//
// O token fica no Keychain (iOS) / Keystore (Android) via expo-secure-store,
// nunca no AsyncStorage. No modo demonstração este módulo não é usado.
import * as SecureStore from 'expo-secure-store'

const CHAVE = 'bm-access-token'

export async function lerToken(): Promise<string | null> {
  return SecureStore.getItemAsync(CHAVE)
}

export async function gravarToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(CHAVE, token, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY })
}

export async function apagarToken(): Promise<void> {
  await SecureStore.deleteItemAsync(CHAVE)
}

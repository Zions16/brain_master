// Fonte de dados do modo `demo` (padrão).
//
// Repositório de demonstração de @brain-master/demo — o MESMO usado pelo web.
// Dados fictícios ficam só no aparelho (AsyncStorage). Com
// EXPO_PUBLIC_DATA_MODE=api, o metro.config.js troca este arquivo por
// `fonte.api.ts`, e nada de @brain-master/demo/fonte entra no bundle.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { CHAVE_DEMO_DB, definirArmazenamentoDemo, definirSessaoDemo, demoRepository } from '@brain-master/demo/fonte'
import { useSessao } from '@/lib/sessao'
import type { FonteDados } from './fonte-tipos'

// O repositório lê de forma síncrona; o AsyncStorage é assíncrono.
// Por isso a base é pré-carregada em memória antes de abrir as telas
// (prepararDadosDemo) e as gravações vão para o disco em segundo plano.
const memoria = new Map<string, string>()
let gravacaoPendente: ReturnType<typeof setTimeout> | null = null

function gravarNoDisco(chave: string) {
  if (gravacaoPendente) clearTimeout(gravacaoPendente)
  gravacaoPendente = setTimeout(() => {
    const valor = memoria.get(chave)
    if (valor === undefined) AsyncStorage.removeItem(chave).catch(() => {})
    else AsyncStorage.setItem(chave, valor).catch(() => {})
  }, 400)
}

definirArmazenamentoDemo({
  ler: (k) => memoria.get(k) ?? null,
  gravar: (k, v) => {
    memoria.set(k, v)
    gravarNoDisco(k)
  },
  remover: (k) => {
    memoria.delete(k)
    gravarNoDisco(k)
  },
})

definirSessaoDemo(() => useSessao.getState().usuario)

async function prepararDadosDemo(): Promise<void> {
  try {
    const salvo = await AsyncStorage.getItem(CHAVE_DEMO_DB)
    if (salvo) memoria.set(CHAVE_DEMO_DB, salvo)
  } catch {
    // sem armazenamento: a demo gera dados novos em memória
  }
}

export const fonte: FonteDados = { modo: 'demo', repo: demoRepository, preparar: prepararDadosDemo, auth: null }

// Ponto único de acesso a dados do app.
//
// Entrega 1 (atual): repositório de demonstração de @brain-master/demo — o MESMO
// usado pelo web. Dados fictícios ficam só no aparelho (AsyncStorage).
// Entrega 2: criar `data/api-repository.ts` com as mesmas assinaturas usando
// `lib/api.ts` e trocar a linha `repo`. As telas e os hooks não mudam.
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  CHAVE_DEMO_DB,
  definirArmazenamentoDemo,
  definirSessaoDemo,
  demoRepository,
  type Repository,
} from '@brain-master/demo'
import { useSessao } from '@/lib/sessao'

/** Nesta entrega o app só tem o repositório de demonstração. */
export const MODO_DEMONSTRACAO = true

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

export async function prepararDadosDemo(): Promise<void> {
  try {
    const salvo = await AsyncStorage.getItem(CHAVE_DEMO_DB)
    if (salvo) memoria.set(CHAVE_DEMO_DB, salvo)
  } catch {
    // sem armazenamento: a demo gera dados novos em memória
  }
}

export const repo: Repository = demoRepository

// Fonte de dados do modo `api` (EXPO_PUBLIC_DATA_MODE=api).
//
// Sprint 2: AUTENTICAÇÃO REAL — login por e-mail e por código, cadastro,
// recuperação de senha, sessão restaurada ao abrir o app e logout que revoga.
// O refresh fica no SecureStore; o access só em memória (api-client).
// Contagem de pendências e histórico da folha usam o cliente compartilhado.
import { Platform } from 'react-native'
import {
  criarGestorSessao,
  criarMedicoes,
  criarObras,
  criarServicos,
  criarEquipe,
  criarLeituraFolha,
  criarRepositorioApi,
} from '@brain-master/api-client'
import { useSessao, type UsuarioSessao } from '@/lib/sessao'
import { armazenamentoSeguro } from '@/lib/token-seguro'
import type { FonteDados } from './fonte-tipos'

const gestor = criarGestorSessao({
  // validada no bundle pelo metro.config.js
  baseUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
  armazenamento: armazenamentoSeguro,
  aparelho: `App ${Platform.OS === 'ios' ? 'iOS' : 'Android'}`,
  // sessão revogada/expirada em outro lugar: volta para o login
  aoEncerrar: () => useSessao.getState().definirUsuario(null),
})

async function carregarUsuario(): Promise<UsuarioSessao> {
  const p = await gestor.eu()
  const u: UsuarioSessao = { id: p.id, nome: p.nome, perfil: p.perfil, empresa_id: p.empresa.id }
  useSessao.getState().definirUsuario(u)
  return u
}

export const fonte: FonteDados = {
  modo: 'api',
  repo: criarRepositorioApi(gestor.cliente),
  folha: criarLeituraFolha(gestor.cliente),
  medicoes: criarMedicoes(gestor.cliente),
  obras: criarObras(gestor.cliente),
  servicos: criarServicos(gestor.cliente),
  equipe: criarEquipe(gestor.cliente),
  preparar: async () => {
    try {
      if (await gestor.restaurar()) await carregarUsuario()
      else useSessao.getState().definirUsuario(null)
    } catch {
      // sem rede ao abrir: mantém o refresh guardado e pede login nesta abertura
      useSessao.getState().definirUsuario(null)
    }
  },
  auth: {
    entrarComEmail: async (email, senha) => {
      await gestor.entrarComEmail(email, senha)
      return carregarUsuario()
    },
    entrarComCodigo: async (codigo) => {
      await gestor.entrarComCodigo(codigo)
      return carregarUsuario()
    },
    cadastrar: async (dados) => {
      await gestor.cadastrar(dados)
      return carregarUsuario()
    },
    recuperarSenha: (email) => gestor.recuperarSenha(email),
    sair: async () => {
      await gestor.sair()
      useSessao.getState().definirUsuario(null)
    },
    perfil: () => gestor.eu(),
    encerrarTodas: async () => {
      await gestor.cliente.post('/api/v1/auth/sessoes/encerrar-todas').catch(() => undefined)
      await gestor.sair()
      useSessao.getState().definirUsuario(null)
    },
  },
}

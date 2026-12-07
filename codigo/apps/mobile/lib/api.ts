// Cliente da API Fastify para a Entrega 2. NÃO é usado no modo demonstração.
//
// O app fala somente com a API: autorização por empresa/obra/perfil é decidida
// lá (e na RLS). O app nunca acessa o Supabase diretamente nem guarda chaves
// de serviço. Variáveis EXPO_PUBLIC_* ficam dentro do app instalado: só URLs
// públicas podem ir nelas.
import axios from 'axios'
import { apagarToken, lerToken } from './token-seguro'

export const api = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 15000,
})

api.interceptors.request.use(async (config) => {
  const token = await lerToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => {
    // a API responde { data: ... }
    if (res.data !== null && typeof res.data === 'object' && 'data' in res.data) res.data = res.data.data
    return res
  },
  async (erro) => {
    if (erro.response?.status === 401) await apagarToken()
    return Promise.reject(erro)
  },
)

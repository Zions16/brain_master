// Contrato de autenticação (ADR-010): a API emite todos os tokens.
import type { Perfil } from '@brain-master/shared/tipos'

export type TipoSujeito = 'usuario' | 'funcionario'

/** Usuário dentro da sessão emitida pela API. */
export interface UsuarioDaSessao {
  id: string
  empresa_id: string
  nome: string
  perfil: Perfil
  sessao_id: string
}

/** Resposta de login, cadastro, aceite de convite e renovação. */
export interface SessaoEmitida {
  access_token: string
  /** `<sid>.<segredo>`; guardar só em cookie httpOnly (web) ou SecureStore (mobile). */
  refresh_token: string
  /** validade do access_token, em segundos */
  expires_in: number
  usuario: UsuarioDaSessao
}

/** GET /auth/eu — perfil autenticado, sem dados sensíveis. */
export interface PerfilAutenticado {
  id: string
  tipo: TipoSujeito
  nome: string
  /** null para funcionários (entram por código) e engenheiros com e-mail interno */
  email: string | null
  perfil: Perfil
  empresa: { id: string; nome: string; status: 'ativo' | 'suspenso' | 'cancelado' }
  conta: { ativa: boolean }
  /** ações permitidas pela matriz (@brain-master/permissoes) */
  permissoes: string[]
  sessao_id: string
}

export type PerfilConvidavel = 'GESTOR' | 'FINANCEIRO' | 'COMPRAS'

export interface Convite {
  id: string
  email: string
  nome: string | null
  perfil: PerfilConvidavel
  criado_em: string
  expira_em: string
  aceito_em: string | null
  revogado_em: string | null
  situacao: 'pendente' | 'aceito' | 'revogado' | 'expirado'
}

export interface UsuarioDaEmpresa {
  id: string
  nome: string
  email: string | null
  perfil: Perfil
  ativo: boolean
  created_at: string
  /** engenheiros: quando o código de acesso foi gerado */
  codigo_acesso_gerado_em: string | null
}

export interface EmpresaDetalhe {
  id: string
  nome: string
  cnpj: string | null
  status: 'ativo' | 'suspenso' | 'cancelado'
  plano: string
  gestor_responsavel: { id: string; nome: string } | null
  created_at: string
}

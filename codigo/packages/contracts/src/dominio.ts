// Tipos de domínio do Brain Master (contrato entre API, web e mobile).
// Base: packages/shared/tipos.ts. Campos marcados como "proposto" ainda NÃO
// existem na API/banco; entram nos módulos da integração (ver
// PLANO_FINALIZACAO_BRAIN_MASTER.md).
import type {
  Perfil,
  StatusObra,
  StatusPagamento,
  TipoCobranca,
  TipoPagamento,
  UnidadeMedida,
} from '@brain-master/shared/tipos'

export type { Perfil, StatusObra, StatusPagamento, TipoCobranca, TipoPagamento, UnidadeMedida }

export type Periodicidade = 'semanal' | 'quinzenal' | 'mensal'

/** Período de pagamento (RN-012). */
export interface Periodo {
  inicio: string
  fim: string
  rotulo: string
}

/** Status usados pela API hoje: engenheiro cria `pendente_aprovacao`, gestor cria `ativa`. */
export type StatusMedicao = 'pendente_aprovacao' | 'ativa' | 'corrigida' | 'cancelada'

export interface Empresa {
  id: string
  nome: string
  cnpj: string
  cidade: string
}

export interface UsuarioSistema {
  id: string
  empresa_id: string
  nome: string
  email: string
  perfil: Exclude<Perfil, 'FUNCIONARIO'>
  token_acesso?: string
  ultimo_acesso: string
}

export interface Obra {
  id: string
  empresa_id: string
  nome: string
  codigo: string
  endereco: string
  cidade: string
  cliente: string
  tipo: string
  responsavel_id: string
  engenheiros_ids: string[]
  data_inicio: string
  data_prev_fim: string
  status: StatusObra
  valor_contrato: number
  /** proposto — periodicidade de pagamento por obra (RN-012) */
  periodicidade: Periodicidade
  /** proposto — avanço físico informado pelo engenheiro (0–100) */
  avanco_fisico: number
  created_at: string
}

export interface Funcionario {
  id: string
  empresa_id: string
  obra_ids: string[]
  nome: string
  funcao: string
  cpf_final: string
  telefone: string
  tipo_pagamento: TipoPagamento
  token_acesso: string
  ativo: boolean
  admissao: string
  created_at: string
}

export interface Servico {
  id: string
  obra_id: string
  nome: string
  categoria: string
  unidade_medida: UnidadeMedida
  tipo_cobranca: TipoCobranca
  valor_pagamento: number
  valor_cobranca: number
  /** proposto — quantidade orçada para acompanhar avanço */
  quantidade_prevista: number
  ativo: boolean
  created_at: string
}

/** proposto — histórico de preço do serviço (vigência). Hoje a API só guarda o valor atual. */
export interface PrecoHistorico {
  id: string
  servico_id: string
  valor_pagamento: number
  valor_cobranca: number
  vigente_desde: string
  alterado_por: string
  motivo: string
}

export interface Medicao {
  id: string
  numero: number
  obra_id: string
  funcionario_id: string
  servico_id: string
  quantidade: number
  /** snapshot do preço no momento do registro (RN-001) */
  valor_unitario: number
  valor_calculado: number
  valor_cobranca_calculado: number
  data: string
  medido_por: string
  aprovado_por?: string
  status: StatusMedicao
  observacao?: string
  /** proposto — medição que esta substitui (correção, RN-003) */
  substitui_id?: string
  /** proposto — medição que substituiu esta */
  substituida_por_id?: string
  created_at: string
}

export interface MedicaoHistorico {
  id: string
  medicao_id: string
  alterado_por: string
  data_alteracao: string
  acao: 'criada' | 'aprovada' | 'rejeitada' | 'corrigida' | 'substituta' | 'cancelada'
  campo_alterado: string
  valor_anterior: string
  valor_novo: string
  motivo: string
}

export interface Pagamento {
  id: string
  obra_id: string
  funcionario_id: string
  fechamento_id?: string
  periodo_inicio: string
  periodo_fim: string
  valor_total: number
  total_medicoes: number
  data_pagamento?: string
  pago_por?: string
  forma_pagamento?: string
  status: StatusPagamento
  observacao?: string
  created_at: string
}

/** proposto — registro do fechamento de período (hoje a API calcula sob demanda) */
export interface Fechamento {
  id: string
  codigo: string
  periodicidade: Periodicidade
  periodo_inicio: string
  periodo_fim: string
  obra_ids: string[]
  total_medicoes: number
  total_funcionarios: number
  valor_total: number
  fechado_por: string
  fechado_em: string
  pagamento_ids: string[]
}

export type StatusAssinatura = 'trial' | 'active' | 'past_due' | 'canceled'

export interface Fatura {
  id: string
  numero: string
  emitida_em: string
  vencimento: string
  obras_ativas: number
  valor: number
  status: 'paga' | 'em_aberto' | 'falhou'
}

export interface Assinatura {
  status: StatusAssinatura
  plano: 'starter' | 'pro' | 'enterprise'
  trial_inicio: string
  trial_fim: string
  proxima_cobranca: string
  obras_ativas: number
  forma_pagamento?: string
  faturas: Fatura[]
}

export interface AtividadeRecente {
  id: string
  tipo: 'medicao' | 'aprovacao' | 'correcao' | 'pagamento' | 'obra' | 'funcionario' | 'fechamento' | 'servico'
  descricao: string
  autor: string
  data: string
  href?: string
}

export interface Notificacao {
  id: string
  titulo: string
  descricao: string
  data: string
  lida: boolean
  href?: string
  severidade: 'info' | 'atencao' | 'critico'
  perfis: Perfil[]
}

// ── Materiais (prévia Fase 2 — sem regra de negócio implementada) ─────────────

export interface Material {
  id: string
  nome: string
  categoria: string
  unidade: string
  estoque_atual: number
  estoque_minimo: number
  obra_id: string
}

export interface MovimentacaoMaterial {
  id: string
  material_id: string
  obra_id: string
  tipo: 'entrada' | 'saida'
  quantidade: number
  data: string
  responsavel: string
  documento?: string
}

export interface SolicitacaoMaterial {
  id: string
  codigo: string
  material_id: string
  obra_id: string
  quantidade: number
  solicitante: string
  data: string
  urgencia: 'normal' | 'alta'
  status: 'aberta' | 'em_cotacao' | 'atendida'
}

export interface DemoDB {
  versao: number
  gerado_em: string
  empresa: Empresa
  usuarios: UsuarioSistema[]
  obras: Obra[]
  funcionarios: Funcionario[]
  servicos: Servico[]
  precos: PrecoHistorico[]
  medicoes: Medicao[]
  historico: MedicaoHistorico[]
  pagamentos: Pagamento[]
  fechamentos: Fechamento[]
  assinatura: Assinatura
  atividades: AtividadeRecente[]
  notificacoes: Notificacao[]
  materiais: Material[]
  movimentacoes: MovimentacaoMaterial[]
  solicitacoes: SolicitacaoMaterial[]
  onboarding_concluido: boolean
}

/** Sessão de demonstração — NÃO é autenticação. */
export interface SessaoDemo {
  perfil: Perfil
  usuario_id: string
  nome: string
  /** quando perfil = FUNCIONARIO */
  funcionario_id?: string
}

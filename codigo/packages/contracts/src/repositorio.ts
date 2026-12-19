// Contrato das operações de dados do produto.
//
// Esta interface é o que web e mobile esperam de QUALQUER fonte de dados.
// Hoje há duas implementações:
//   - demonstração: `@brain-master/demo/fonte` (dados fictícios no aparelho);
//   - API: `@brain-master/api-client` (prevista; nesta sprint ainda responde
//     NAO_IMPLEMENTADO em todas as operações — nenhuma tela usa a API).
//
// Os controles exclusivos da demonstração (restaurar a base fictícia, simular
// estados da assinatura) ficam em `DemoControls`, fora do contrato do produto.
import type { AnaliseFinanceira, FiltroAnaliseFinanceira } from './financeiro'
import type { FiltroRentabilidadeProducao, RentabilidadeProducao } from './producao'
import type {
  Assinatura,
  AtividadeRecente,
  Empresa,
  Fatura,
  Fechamento,
  Funcionario,
  Material,
  Medicao,
  MedicaoHistorico,
  MovimentacaoMaterial,
  Notificacao,
  Obra,
  Pagamento,
  Periodicidade,
  Periodo,
  PrecoHistorico,
  Servico,
  SolicitacaoMaterial,
  StatusAssinatura,
  UnidadeMedida,
  UsuarioSistema,
} from './dominio'

// ── Visões compostas ─────────────────────────────────────────────────────────

export interface MedicaoView extends Medicao {
  obra_nome: string
  obra_codigo: string
  funcionario_nome: string
  funcionario_funcao: string
  servico_nome: string
  servico_categoria: string
  unidade: UnidadeMedida
  medido_por_nome: string
  aprovado_por_nome?: string
  /** fechamento que já incluiu esta medição (não pode mais ser corrigida/cancelada) */
  fechada_em?: {
    pagamento_id: string
    fechamento_codigo?: string
    status: Pagamento['status']
  }
}

export interface ObraResumo extends Obra {
  engenheiro_nome: string
  total_produzido: number
  total_cobranca: number
  total_pago: number
  total_pagamento_pendente: number
  producao_em_aberto: number
  total_medicoes: number
  pendentes_aprovacao: number
  equipe_ativa: number
  ultima_medicao?: string
  progresso_prazo: number
  dias_restantes: number
}

// `type` (e não `interface`) para aceitar índice implícito nos componentes de gráfico.
export type PontoSerieSemanal = {
  semana: string
  rotulo: string
  valor: number
  medicoes: number
}

export interface EmpresaView extends Empresa {
  onboarding_concluido: boolean
}

export interface AlertaDashboard {
  id: string
  titulo: string
  descricao: string
  href: string
  severidade: 'atencao' | 'critico' | 'info'
}

export interface Dashboard {
  obras_ativas: number
  obras_total: number
  funcionarios_ativos: number
  funcionarios_em_campo: number
  producao_mes: number
  producao_mes_anterior: number
  a_pagar_total: number
  pagamentos_pendentes_valor: number
  pagamentos_pendentes_qtd: number
  producao_em_aberto: number
  pendentes_aprovacao_qtd: number
  pendentes_aprovacao_valor: number
  financeiro: { contratado: number; cobranca_producao: number; custo_mao_obra: number; pago: number }
  serie_producao: PontoSerieSemanal[]
  serie_cobranca: PontoSerieSemanal[]
  custo_por_obra: { obra_id: string; obra: string; custo: number }[]
  atividades: AtividadeRecente[]
  ultimas_medicoes: MedicaoView[]
  alertas: AlertaDashboard[]
  obras: ObraResumo[]
}

export interface ServicoExecucao extends Servico {
  executado: number
  valor_produzido: number
  percentual: number
}

export interface ObraPainel {
  serie: PontoSerieSemanal[]
  servicos: ServicoExecucao[]
  equipe: {
    id: string
    nome: string
    funcao: string
    ativo: boolean
    total_produzido: number
    em_aberto: number
    medicoes: number
    ultima: string | undefined
  }[]
  ultimas: MedicaoView[]
  pagamentos: Pagamento[]
}

export interface SalvarObraInput {
  id?: string
  nome: string
  cliente: string
  endereco: string
  cidade: string
  tipo: string
  data_inicio: string
  data_prev_fim: string
  valor_contrato: number
  periodicidade: Periodicidade
  responsavel_id: string
  status?: Obra['status']
}

export interface FuncionarioListaItem extends Funcionario {
  obras: { id: string; nome: string }[]
  producao_30d: number
  a_receber: number
  ultima_medicao: string | undefined
}

export interface PagamentoComObra extends Pagamento {
  obra_nome: string
}

export interface FuncionarioDetalhe extends Funcionario {
  obras: { id: string; nome: string; codigo: string; status: Obra['status'] }[]
  producao_total: number
  producao_mes: number
  em_aberto: number
  pendente_aprovacao: number
  pagamento_pendente: number
  recebido: number
  serie: PontoSerieSemanal[]
  por_servico: { valor: number; servico: string; unidade: UnidadeMedida; quantidade: number }[]
  medicoes: MedicaoView[]
  pagamentos: PagamentoComObra[]
}

export interface SalvarFuncionarioInput {
  id?: string
  nome: string
  funcao: string
  telefone: string
  obra_ids: string[]
  tipo_pagamento: Funcionario['tipo_pagamento']
  ativo?: boolean
}

export interface ServicoListaItem extends Servico {
  obra_nome: string
  executado: number
  medicoes: number
  reajustes: number
}

export interface ServicoDetalhe extends Servico {
  obra_nome: string
  precos: (PrecoHistorico & { alterado_por_nome: string })[]
  executado: number
  valor_produzido: number
  por_preco: { valor: number; quantidade: number; valor_unitario: number; medicoes: number }[]
  ultimas: MedicaoView[]
}

export interface CriarServicoInput {
  obra_id: string
  nome: string
  categoria: string
  unidade_medida: UnidadeMedida
  valor_pagamento: number
  valor_cobranca: number
  quantidade_prevista: number
}

export interface HistoricoMedicaoView extends MedicaoHistorico {
  alterado_por_nome: string
  medicao_numero: number | undefined
}

export interface MedicaoDetalhe {
  medicao: MedicaoView
  /** cadeia de correções (RN-003): da original até a vigente */
  cadeia: MedicaoView[]
  historico: HistoricoMedicaoView[]
}

export interface CriarMedicaoInput {
  obra_id: string
  funcionario_id: string
  servico_id: string
  quantidade: number
  data: string
  observacao?: string
}

export interface DecisaoAprovacao extends MedicaoHistorico {
  alterado_por_nome: string
  medicao: MedicaoView
}

export interface FilaAprovacoes {
  pendentes: MedicaoView[]
  decisoes: DecisaoAprovacao[]
}

export interface PagamentoComNomes extends Pagamento {
  funcionario_nome: string
  obra_nome: string
}

export interface PainelFinanceiro {
  periodo: Periodo
  producao_periodo: number
  em_aberto: number
  pendente_valor: number
  pendente_qtd: number
  pago_30d: number
  aguardando_aprovacao: number
  mensal: { mes: string; rotulo: string; pago: number; producao: number }[]
  por_obra: {
    obra_id: string
    obra: string
    periodicidade: Periodicidade
    producao_periodo: number
    pendente: number
    em_aberto: number
  }[]
  proximos: PagamentoComNomes[]
  ultimos_fechamentos: Fechamento[]
}

export interface Folha {
  inicio: string
  fim: string
  rotulo: string
  linhas: {
    funcionario_id: string
    nome: string
    funcao: string
    ativo: boolean
    medicoes: number
    producao: number
    aguardando_aprovacao: number
    pago: number
    pendente: number
    em_aberto: number
    por_obra: { obra_id: string; obra: string; valor: number }[]
  }[]
}

export interface PagamentoListaItem extends Pagamento {
  funcionario_nome: string
  funcionario_funcao: string
  obra_nome: string
  pago_por_nome: string
  fechamento_codigo: string | undefined
}

export interface RealizarPagamentoInput {
  forma_pagamento: string
  data_pagamento: string
  observacao?: string
}

export interface PreviaFechamento {
  inicio: string
  fim: string
  rotulo: string
  linhas: {
    chave: string
    funcionario_id: string
    nome: string
    funcao: string
    obra_id: string
    obra: string
    medicoes: number
    valor: number
    servicos: { quantidade: number; valor: number; servico: string; unidade: UnidadeMedida }[]
  }[]
  total: number
  total_medicoes: number
  funcionarios: number
  avisos: {
    pendentes_aprovacao: number
    pendentes_aprovacao_valor: number
    ja_fechadas: number
    corrigidas_ou_canceladas: number
  }
}

export interface ConfirmarFechamentoInput {
  inicio: string
  fim: string
  obra_ids: string[]
  periodicidade: Periodicidade
  excluir?: string[]
}

export interface FechamentoListaItem extends Fechamento {
  fechado_por_nome: string
  obras: string[]
  pagos: number
  pendentes: number
}

export interface FechamentoDetalhe extends Fechamento {
  fechado_por_nome: string
  empresa: string
  pagamentos: (PagamentoComNomes & { funcionario_funcao: string })[]
  obras: string[]
}

export interface FiltroRelatorio {
  inicio: string
  fim: string
  obra_id?: string
  funcionario_id?: string
}

export interface Relatorio {
  filtro: FiltroRelatorio
  empresa: string
  rotulo: string
  totais: {
    medicoes: number
    custo: number
    receita: number
    pago: number
    pendente: number
    corrigidas: number
    canceladas: number
    pendentes_aprovacao: number
  }
  por_obra: { id: string; nome: string; medicoes: number; custo: number; receita: number; margem: number; margem_pct: number }[]
  por_funcionario: { id: string; nome: string; funcao: string; medicoes: number; valor: number }[]
  por_servico: {
    id: string
    nome: string
    obra: string
    categoria: string
    unidade: UnidadeMedida
    quantidade: number
    valor: number
    medicoes: number
  }[]
  por_categoria: { categoria: string; valor: number }[]
  serie: { rotulo: string; valor: number }[]
  serie_passo: string
  pagamentos: PagamentoComNomes[]
}

export interface PainelEngenheiro {
  obras: ObraResumo[]
  hoje: MedicaoView[]
  semana: PontoSerieSemanal[]
  aguardando: MedicaoView[]
  decididas: (MedicaoHistorico & { medicao: MedicaoView })[]
  equipe: number
  solicitacoes: number
}

export interface PainelMateriais {
  materiais: (Material & { obra_nome: string })[]
  movimentacoes: (MovimentacaoMaterial & { obra_nome: string; material: string; unidade: string })[]
  solicitacoes: (SolicitacaoMaterial & { obra_nome: string; material: string; unidade: string })[]
}

export type PlanoContratavel = 'starter' | 'pro'

// ── Contrato do produto ──────────────────────────────────────────────────────

export interface Repository {
  // Empresa e painel
  getEmpresa(): Promise<EmpresaView>
  getDashboard(): Promise<Dashboard>
  concluirOnboarding(): Promise<boolean>

  // Obras
  listObras(): Promise<ObraResumo[]>
  getObra(id: string): Promise<ObraResumo>
  getObraPainel(id: string): Promise<ObraPainel>
  salvarObra(dados: SalvarObraInput): Promise<Obra>
  alterarStatusObra(id: string, status: Obra['status']): Promise<Obra>

  // Usuários e acessos
  listUsuarios(): Promise<UsuarioSistema[]>
  criarUsuario(dados: { nome: string; email: string; perfil: UsuarioSistema['perfil'] }): Promise<UsuarioSistema>
  regenerarToken(id: string): Promise<UsuarioSistema>

  // Funcionários
  listFuncionarios(): Promise<FuncionarioListaItem[]>
  getFuncionario(id: string): Promise<FuncionarioDetalhe>
  salvarFuncionario(dados: SalvarFuncionarioInput): Promise<Funcionario>

  // Serviços
  listServicos(obraId?: string): Promise<ServicoListaItem[]>
  getServico(id: string): Promise<ServicoDetalhe>
  criarServico(dados: CriarServicoInput): Promise<Servico>
  /** Novo preço vale só para medições registradas a partir de agora (RN-001). */
  alterarPreco(id: string, dados: { valor_pagamento: number; valor_cobranca: number; motivo: string }): Promise<Servico>
  alternarServicoAtivo(id: string): Promise<Servico>

  // Medições e aprovações
  listMedicoes(filtro?: { obra_id?: string; funcionario_id?: string }): Promise<MedicaoView[]>
  getMedicao(id: string): Promise<MedicaoDetalhe>
  criarMedicao(dados: CriarMedicaoInput): Promise<MedicaoView>
  /** RN-003 — a original fica `corrigida` e uma NOVA medição a substitui. */
  corrigirMedicao(id: string, dados: { quantidade: number; motivo: string }): Promise<MedicaoView>
  cancelarMedicao(id: string, motivo: string): Promise<MedicaoView>
  listAprovacoes(): Promise<FilaAprovacoes>
  aprovarMedicao(id: string, observacao?: string): Promise<MedicaoView>
  rejeitarMedicao(id: string, motivo: string): Promise<MedicaoView>
  contarPendencias(): Promise<{ aprovacoes: number }>
  getPainelEngenheiro(): Promise<PainelEngenheiro>

  // Financeiro, pagamentos e fechamentos
  getFinanceiro(periodicidade: Periodicidade): Promise<PainelFinanceiro>
  /** Análise financeira e rentabilidade (empresa, obras, funcionários, pagamentos). */
  getAnaliseFinanceira(filtro: FiltroAnaliseFinanceira): Promise<AnaliseFinanceira>
  /** Rentabilidade da produção por funcionário (RN-069 a RN-071). */
  getRentabilidadeProducao(filtro: FiltroRentabilidadeProducao): Promise<RentabilidadeProducao>
  getFolha(inicio: string, fim: string): Promise<Folha>
  listPagamentos(filtro?: { funcionario_id?: string }): Promise<PagamentoListaItem[]>
  /** RN-011 — depois de realizado, não volta atrás. */
  realizarPagamento(id: string, dados: RealizarPagamentoInput): Promise<Pagamento>
  cancelarPagamento(id: string, motivo: string): Promise<Pagamento>
  previewFechamento(inicio: string, fim: string, obraIds: string[]): Promise<PreviaFechamento>
  confirmarFechamento(dados: ConfirmarFechamentoInput): Promise<Fechamento>
  listFechamentos(): Promise<FechamentoListaItem[]>
  getFechamento(id: string): Promise<FechamentoDetalhe>

  // Relatórios
  getRelatorio(filtro: FiltroRelatorio): Promise<Relatorio>

  // Assinatura (fluxo completo fica para o módulo de billing)
  getAssinatura(): Promise<Assinatura>
  trocarPlano(plano: PlanoContratavel): Promise<Assinatura>

  // Notificações
  listNotificacoes(): Promise<Notificacao[]>
  marcarNotificacoesLidas(): Promise<boolean>

  // Materiais — prévia da Fase 2 (somente leitura)
  getMateriais(): Promise<PainelMateriais>
}

/** Controles que só existem na demonstração. Nunca vão para a API. */
export interface DemoControls {
  /** Recria a base fictícia do aparelho. */
  restaurarDemo(): Promise<boolean>
  /** Simula um estado da assinatura para apresentar a tela. */
  definirEstadoAssinatura(status: StatusAssinatura): Promise<Assinatura>
}

/**
 * O que as telas recebem hoje. No modo `api`, os controles da demo respondem
 * MODO_DEMO_INDISPONIVEL (as telas que os oferecem serão ajustadas quando
 * forem ligadas à API).
 */
export type RepositorioApp = Repository & DemoControls

/** Nomes das operações do produto, em ordem estável (usado por testes e pelo api-client). */
export const OPERACOES_REPOSITORIO = [
  'getEmpresa', 'getDashboard', 'concluirOnboarding',
  'listObras', 'getObra', 'getObraPainel', 'salvarObra', 'alterarStatusObra',
  'listUsuarios', 'criarUsuario', 'regenerarToken',
  'listFuncionarios', 'getFuncionario', 'salvarFuncionario',
  'listServicos', 'getServico', 'criarServico', 'alterarPreco', 'alternarServicoAtivo',
  'listMedicoes', 'getMedicao', 'criarMedicao', 'corrigirMedicao', 'cancelarMedicao',
  'listAprovacoes', 'aprovarMedicao', 'rejeitarMedicao', 'contarPendencias', 'getPainelEngenheiro',
  'getFinanceiro', 'getAnaliseFinanceira', 'getRentabilidadeProducao', 'getFolha', 'listPagamentos', 'realizarPagamento', 'cancelarPagamento',
  'previewFechamento', 'confirmarFechamento', 'listFechamentos', 'getFechamento',
  'getRelatorio',
  'getAssinatura', 'trocarPlano',
  'listNotificacoes', 'marcarNotificacoesLidas',
  'getMateriais',
] as const satisfies readonly (keyof Repository)[]

export const OPERACOES_DEMO = ['restaurarDemo', 'definirEstadoAssinatura'] as const satisfies readonly (keyof DemoControls)[]

export type { Fatura }

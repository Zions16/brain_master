// Repositório de DEMONSTRAÇÃO.
//
// Compartilhado por web e mobile (packages/demo). Implementa, em memória, as operações que a interface usa. Aplica as regras de
// negócio (regras/negocio.md) e as restrições de perfil para que a demonstração
// se comporte como o produto deve se comportar. NÃO é segurança: a proteção real
// fica na API (service/controller) e na RLS. Na Entrega 2, um `apiRepository`
// com as mesmas assinaturas substitui este arquivo sem mudar as páginas.
import { addDays, diffDays, entre, hojeISO, inicioDaSemana, parseISODate, toISODate } from './dates'
import { carregarDB, restaurarDB, salvarDB } from './db'
import { calcularAnaliseFinanceira, FiltroInvalidoError } from './analise-financeira'
import { gerarFinanceiroFicticio } from './financeiro-ficticio'
import { calcularRentabilidadeProducao } from './rentabilidade-producao'
import {
  calcularValor,
  entraNoPagamento,
  motivoValido,
  MOTIVO_MIN,
  periodoQueContem,
  podeCancelar,
  podeCorrigir,
  rotuloPeriodo,
} from './rules'
import type {
  AtividadeRecente,
  DemoDB,
  Fechamento,
  Funcionario,
  Medicao,
  MedicaoHistorico,
  Obra,
  Pagamento,
  Perfil,
  Periodicidade,
  Servico,
  StatusAssinatura,
  StatusMedicao,
  UnidadeMedida,
  UsuarioSistema,
} from './types'
import type { FiltroAnaliseFinanceira, FiltroRentabilidadeProducao, MedicaoView, ObraResumo, RepositorioApp } from '@brain-master/contracts'

export type { MedicaoView, ObraResumo }

// ── Erros ────────────────────────────────────────────────────────────────────

export class DemoError extends Error {
  constructor(public status: 400 | 403 | 404 | 409, message: string) {
    super(message)
    this.name = 'DemoError'
  }
}

const negado = (msg = 'Seu perfil não tem acesso a esta informação.') => new DemoError(403, msg)
const naoEncontrado = (o: string) => new DemoError(404, `${o} não encontrado(a).`)

// ── Sessão e latência simulada ───────────────────────────────────────────────

export interface UsuarioSessaoDemo {
  id: string
  nome: string
  perfil: Perfil
}
type Sessao = UsuarioSessaoDemo

// Cada app (web, mobile) informa quem está na sessão de demonstração.
let obterSessao: () => UsuarioSessaoDemo | null | undefined = () => null

export function definirSessaoDemo(fn: () => UsuarioSessaoDemo | null | undefined): void {
  obterSessao = fn
}

function sessao(): Sessao {
  const u = obterSessao()
  if (!u) throw new DemoError(403, 'Sessão de demonstração não iniciada.')
  return { id: u.id, nome: u.nome, perfil: u.perfil }
}

function exigir(...perfis: Perfil[]): Sessao {
  const s = sessao()
  if (!perfis.includes(s.perfil)) throw negado()
  return s
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))
const leitura = () => espera(160 + Math.random() * 180)
const escrita = () => espera(420 + Math.random() * 260)

function agoraISO(): string {
  const d = new Date()
  return `${toISODate(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
}

function uid(prefixo: string): string {
  return `${prefixo}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

// ── Escopo por perfil ────────────────────────────────────────────────────────

/** RN-030/031 — obras visíveis ao perfil atual. */
function obrasDoEscopo(db: DemoDB, s: Sessao): Obra[] {
  if (s.perfil === 'ENGENHEIRO') return db.obras.filter((o) => o.engenheiros_ids.includes(s.id))
  if (s.perfil === 'FUNCIONARIO') {
    const f = db.funcionarios.find((x) => x.id === s.id)
    return db.obras.filter((o) => f?.obra_ids.includes(o.id))
  }
  return db.obras
}

function idsObrasEscopo(db: DemoDB, s: Sessao): Set<string> {
  return new Set(obrasDoEscopo(db, s).map((o) => o.id))
}

/** RN-032 — funcionário só vê os próprios dados. */
function garantirFuncionarioVisivel(db: DemoDB, s: Sessao, funcionarioId: string): Funcionario {
  const f = db.funcionarios.find((x) => x.id === funcionarioId)
  if (!f) throw naoEncontrado('Funcionário')
  if (s.perfil === 'FUNCIONARIO' && s.id !== funcionarioId) throw negado('Você só pode ver os seus próprios dados.')
  if (s.perfil === 'COMPRAS') throw negado('O perfil Compras não acessa dados de mão de obra.')
  if (s.perfil === 'ENGENHEIRO') {
    const escopo = idsObrasEscopo(db, s)
    if (!f.obra_ids.some((id) => escopo.has(id))) throw negado()
  }
  return f
}

// ── Views ────────────────────────────────────────────────────────────────────


function nomeUsuario(db: DemoDB, id: string | undefined): string {
  if (!id) return ''
  return db.usuarios.find((u) => u.id === id)?.nome ?? db.funcionarios.find((f) => f.id === id)?.nome ?? ''
}

function pagamentoQueCobre(db: DemoDB, m: Medicao): Pagamento | undefined {
  return db.pagamentos.find(
    (p) =>
      p.status !== 'cancelado' &&
      p.funcionario_id === m.funcionario_id &&
      p.obra_id === m.obra_id &&
      entre(m.data, p.periodo_inicio, p.periodo_fim),
  )
}

function viewMedicao(db: DemoDB, m: Medicao): MedicaoView {
  const obra = db.obras.find((o) => o.id === m.obra_id)!
  const f = db.funcionarios.find((x) => x.id === m.funcionario_id)!
  const s = db.servicos.find((x) => x.id === m.servico_id)!
  const pag = entraNoPagamento(m) ? pagamentoQueCobre(db, m) : undefined
  return {
    ...m,
    obra_nome: obra.nome,
    obra_codigo: obra.codigo,
    funcionario_nome: f.nome,
    funcionario_funcao: f.funcao,
    servico_nome: s.nome,
    servico_categoria: s.categoria,
    unidade: s.unidade_medida,
    medido_por_nome: nomeUsuario(db, m.medido_por),
    aprovado_por_nome: m.aprovado_por ? nomeUsuario(db, m.aprovado_por) : undefined,
    fechada_em: pag
      ? { pagamento_id: pag.id, status: pag.status, fechamento_codigo: db.fechamentos.find((x) => x.id === pag.fechamento_id)?.codigo }
      : undefined,
  }
}


function resumoObra(db: DemoDB, o: Obra): ObraResumo {
  const meds = db.medicoes.filter((m) => m.obra_id === o.id)
  const ativas = meds.filter(entraNoPagamento)
  const pags = db.pagamentos.filter((p) => p.obra_id === o.id)
  const hoje = hojeISO()
  const total = diffDays(o.data_prev_fim, o.data_inicio)
  const decorrido = diffDays(hoje, o.data_inicio)
  return {
    ...o,
    engenheiro_nome: nomeUsuario(db, o.responsavel_id),
    total_produzido: soma(ativas.map((m) => m.valor_calculado)),
    total_cobranca: soma(ativas.map((m) => m.valor_cobranca_calculado)),
    total_pago: soma(pags.filter((p) => p.status === 'realizado').map((p) => p.valor_total)),
    total_pagamento_pendente: soma(pags.filter((p) => p.status === 'pendente').map((p) => p.valor_total)),
    producao_em_aberto: soma(ativas.filter((m) => !pagamentoQueCobre(db, m)).map((m) => m.valor_calculado)),
    total_medicoes: meds.length,
    pendentes_aprovacao: meds.filter((m) => m.status === 'pendente_aprovacao').length,
    equipe_ativa: db.funcionarios.filter((f) => f.ativo && f.obra_ids.includes(o.id)).length,
    ultima_medicao: meds.length ? meds.reduce((a, b) => (a.data > b.data ? a : b)).data : undefined,
    progresso_prazo: Math.max(0, Math.min(100, Math.round((decorrido / Math.max(total, 1)) * 100))),
    dias_restantes: diffDays(o.data_prev_fim, hoje),
  }
}

function soma(v: number[]): number {
  return Math.round(v.reduce((a, b) => a + b, 0) * 100) / 100
}

/** Perfis sem acesso a valores de mão de obra recebem a obra sem números financeiros (RN-033). */
function ocultarValores<T extends ObraResumo>(o: T): T {
  return { ...o, valor_contrato: 0, total_produzido: 0, total_cobranca: 0, total_pago: 0, total_pagamento_pendente: 0, producao_em_aberto: 0 }
}

function registrarAtividade(db: DemoDB, a: Omit<AtividadeRecente, 'id' | 'data'>) {
  db.atividades.unshift({ id: uid('atv'), data: agoraISO(), ...a })
  db.atividades = db.atividades.slice(0, 40)
}

function registrarHistorico(db: DemoDB, h: Omit<MedicaoHistorico, 'id' | 'data_alteracao'>) {
  db.historico.push({ id: uid('hist'), data_alteracao: agoraISO(), ...h })
}

function serieSemanal(medicoes: Medicao[], semanas: number, campo: 'valor_calculado' | 'valor_cobranca_calculado' = 'valor_calculado') {
  const fimSemanaAtual = inicioDaSemana(hojeISO())
  const lista: Array<{ semana: string; rotulo: string; valor: number; medicoes: number }> = []
  for (let i = semanas - 1; i >= 0; i--) {
    const ini = addDays(fimSemanaAtual, -7 * i)
    const fim = addDays(ini, 6)
    const doPeriodo = medicoes.filter((m) => entraNoPagamento(m) && entre(m.data, ini, fim))
    const d = parseISODate(ini)
    lista.push({
      semana: ini,
      rotulo: `${d.getDate()}/${d.getMonth() + 1}`,
      valor: soma(doPeriodo.map((m) => m[campo])),
      medicoes: doPeriodo.length,
    })
  }
  return lista
}

// ═════════════════════════════════════════════════════════════════════════════
// Repositório
// ═════════════════════════════════════════════════════════════════════════════

export const demoRepository = {
  // ── Base ───────────────────────────────────────────────────────────────────
  async getEmpresa() {
    await leitura()
    const db = carregarDB()
    return { ...db.empresa, onboarding_concluido: db.onboarding_concluido }
  },

  async restaurarDemo() {
    await escrita()
    restaurarDB()
    return true
  },

  // ── Dashboard do gestor ────────────────────────────────────────────────────
  async getDashboard() {
    await leitura()
    exigir('GESTOR', 'FINANCEIRO')
    const db = carregarDB()
    const hoje = hojeISO()
    const mesIni = toISODate(new Date(parseISODate(hoje).getFullYear(), parseISODate(hoje).getMonth(), 1))
    const diaDoMes = diffDays(hoje, mesIni)
    const mesAntIni = toISODate(new Date(parseISODate(hoje).getFullYear(), parseISODate(hoje).getMonth() - 1, 1))
    const mesAntComparavel = addDays(mesAntIni, diaDoMes)

    const ativas = db.medicoes.filter(entraNoPagamento)
    const producaoMes = soma(ativas.filter((m) => entre(m.data, mesIni, hoje)).map((m) => m.valor_calculado))
    const producaoMesAnt = soma(ativas.filter((m) => entre(m.data, mesAntIni, mesAntComparavel)).map((m) => m.valor_calculado))
    const obras = db.obras.map((o) => resumoObra(db, o))
    const pagPend = db.pagamentos.filter((p) => p.status === 'pendente')
    const pendAprov = db.medicoes.filter((m) => m.status === 'pendente_aprovacao')
    const aberto = soma(ativas.filter((m) => !pagamentoQueCobre(db, m)).map((m) => m.valor_calculado))
    const ativasObras = obras.filter((o) => o.status === 'ativa')

    const custoPorObra = obras
      .filter((o) => o.status !== 'encerrada')
      .map((o) => ({
        obra_id: o.id,
        obra: o.nome,
        custo: soma(ativas.filter((m) => m.obra_id === o.id && entre(m.data, addDays(hoje, -29), hoje)).map((m) => m.valor_calculado)),
      }))
      .sort((a, b) => b.custo - a.custo)

    const alertas: Array<{ id: string; titulo: string; descricao: string; href: string; severidade: 'atencao' | 'critico' | 'info' }> = []
    if (pendAprov.length) alertas.push({ id: 'a-aprov', titulo: pendAprov.length === 1 ? '1 medição aguardando aprovação' : `${pendAprov.length} medições aguardando aprovação`, descricao: `Somam ${pendAprov.length ? soma(pendAprov.map((m) => m.valor_calculado)).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : ''} e ainda não entram no pagamento.`, href: '/aprovacoes', severidade: 'atencao' })
    if (pagPend.length) alertas.push({ id: 'a-pag', titulo: pagPend.length === 1 ? '1 pagamento pendente' : `${pagPend.length} pagamentos pendentes`, descricao: 'Gerados no último fechamento e ainda não marcados como realizados.', href: '/financeiro/pagamentos', severidade: 'atencao' })
    for (const o of ativasObras) {
      if (o.dias_restantes <= 45 && o.avanco_fisico < 90) alertas.push({ id: `a-prazo-${o.id}`, titulo: `${o.nome}: prazo apertado`, descricao: `${o.dias_restantes} dias para o término previsto, avanço físico de ${o.avanco_fisico}%.`, href: `/obras/${o.id}`, severidade: 'critico' })
    }
    const pausadas = obras.filter((o) => o.status === 'pausada')
    for (const o of pausadas) alertas.push({ id: `a-pausa-${o.id}`, titulo: `${o.nome} está pausada`, descricao: 'Sem medições desde a pausa. Equipe pode ser realocada.', href: `/obras/${o.id}`, severidade: 'info' })

    const ultimas = [...db.medicoes].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 6).map((m) => viewMedicao(db, m))

    return {
      obras_ativas: ativasObras.length,
      obras_total: obras.length,
      funcionarios_ativos: db.funcionarios.filter((f) => f.ativo).length,
      funcionarios_em_campo: new Set(ativas.filter((m) => entre(m.data, addDays(hoje, -6), hoje)).map((m) => m.funcionario_id)).size,
      producao_mes: producaoMes,
      producao_mes_anterior: producaoMesAnt,
      a_pagar_total: soma([...pagPend.map((p) => p.valor_total), aberto]),
      pagamentos_pendentes_valor: soma(pagPend.map((p) => p.valor_total)),
      pagamentos_pendentes_qtd: pagPend.length,
      producao_em_aberto: aberto,
      pendentes_aprovacao_qtd: pendAprov.length,
      pendentes_aprovacao_valor: soma(pendAprov.map((m) => m.valor_calculado)),
      financeiro: {
        contratado: soma(ativasObras.map((o) => o.valor_contrato)),
        cobranca_producao: soma(obras.map((o) => o.total_cobranca)),
        custo_mao_obra: soma(obras.map((o) => o.total_produzido)),
        pago: soma(obras.map((o) => o.total_pago)),
      },
      serie_producao: serieSemanal(db.medicoes, 10),
      serie_cobranca: serieSemanal(db.medicoes, 10, 'valor_cobranca_calculado'),
      custo_por_obra: custoPorObra,
      atividades: db.atividades.slice(0, 8),
      ultimas_medicoes: ultimas,
      alertas,
      obras: obras.filter((o) => o.status !== 'encerrada'),
    }
  },

  // ── Obras ──────────────────────────────────────────────────────────────────
  async listObras() {
    await leitura()
    const s = sessao()
    const db = carregarDB()
    const lista = obrasDoEscopo(db, s).map((o) => resumoObra(db, o))
    return s.perfil === 'COMPRAS' || s.perfil === 'FUNCIONARIO' ? lista.map(ocultarValores) : lista
  },

  async getObra(id: string) {
    await leitura()
    const s = sessao()
    const db = carregarDB()
    const o = db.obras.find((x) => x.id === id)
    if (!o) throw naoEncontrado('Obra')
    if (!idsObrasEscopo(db, s).has(id)) throw negado('Esta obra não está vinculada ao seu usuário.')
    const r = resumoObra(db, o)
    return s.perfil === 'COMPRAS' ? ocultarValores(r) : r
  },

  async getObraPainel(id: string) {
    await leitura()
    const s = sessao()
    if (s.perfil === 'COMPRAS' || s.perfil === 'FUNCIONARIO') throw negado()
    const db = carregarDB()
    if (!idsObrasEscopo(db, s).has(id)) throw negado('Esta obra não está vinculada ao seu usuário.')
    const meds = db.medicoes.filter((m) => m.obra_id === id)
    const ativas = meds.filter(entraNoPagamento)
    const servicos = db.servicos.filter((x) => x.obra_id === id).map((sv) => {
      const doServ = ativas.filter((m) => m.servico_id === sv.id)
      const executado = soma(doServ.map((m) => m.quantidade))
      return {
        ...sv,
        executado,
        valor_produzido: soma(doServ.map((m) => m.valor_calculado)),
        percentual: sv.quantidade_prevista ? Math.min(100, Math.round((executado / sv.quantidade_prevista) * 100)) : 0,
      }
    })
    const equipe = db.funcionarios.filter((f) => f.obra_ids.includes(id)).map((f) => {
      const doFunc = ativas.filter((m) => m.funcionario_id === f.id)
      return {
        id: f.id,
        nome: f.nome,
        funcao: f.funcao,
        ativo: f.ativo,
        total_produzido: soma(doFunc.map((m) => m.valor_calculado)),
        em_aberto: soma(doFunc.filter((m) => !pagamentoQueCobre(db, m)).map((m) => m.valor_calculado)),
        medicoes: doFunc.length,
        ultima: doFunc.length ? doFunc.reduce((a, b) => (a.data > b.data ? a : b)).data : undefined,
      }
    }).sort((a, b) => b.total_produzido - a.total_produzido)
    return {
      serie: serieSemanal(meds, 10),
      servicos,
      equipe,
      ultimas: [...meds].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 8).map((m) => viewMedicao(db, m)),
      pagamentos: db.pagamentos.filter((p) => p.obra_id === id),
    }
  },

  async salvarObra(dados: {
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
  }) {
    await escrita()
    exigir('GESTOR')
    const db = carregarDB()
    if (!dados.nome.trim()) throw new DemoError(400, 'Informe o nome da obra.')
    if (dados.data_prev_fim < dados.data_inicio) throw new DemoError(400, 'A previsão de término deve ser depois do início.')
    const { id, ...campos } = dados
    if (id) {
      const o = db.obras.find((x) => x.id === id)
      if (!o) throw naoEncontrado('Obra')
      Object.assign(o, {
        ...dados,
        engenheiros_ids: Array.from(new Set([dados.responsavel_id, ...o.engenheiros_ids])),
        status: dados.status ?? o.status,
      })
      registrarAtividade(db, { tipo: 'obra', descricao: `Dados da obra ${o.nome} atualizados`, autor: sessao().nome, href: `/obras/${o.id}` })
      salvarDB()
      return o
    }
    const seq = Math.max(...db.obras.map((x) => Number(x.codigo.replace(/\D/g, '')) || 0)) + 1
    const nova: Obra = {
      ...campos,
      id: uid('obra'),
      empresa_id: db.empresa.id,
      codigo: `OBR-${String(seq).padStart(3, '0')}`,
      engenheiros_ids: [dados.responsavel_id],
      status: 'ativa',
      avanco_fisico: 0,
      created_at: agoraISO(),
    }
    db.obras.unshift(nova)
    registrarAtividade(db, { tipo: 'obra', descricao: `Obra ${nova.nome} cadastrada`, autor: sessao().nome, href: `/obras/${nova.id}` })
    salvarDB()
    return nova
  },

  async alterarStatusObra(id: string, status: Obra['status']) {
    await escrita()
    exigir('GESTOR')
    const db = carregarDB()
    const o = db.obras.find((x) => x.id === id)
    if (!o) throw naoEncontrado('Obra')
    o.status = status
    registrarAtividade(db, { tipo: 'obra', descricao: `Obra ${o.nome} marcada como ${status}`, autor: sessao().nome, href: `/obras/${o.id}` })
    salvarDB()
    return o
  },

  // ── Usuários (engenheiros e acessos) ───────────────────────────────────────
  async listUsuarios() {
    await leitura()
    const s = sessao()
    const db = carregarDB()
    if (s.perfil === 'GESTOR') return db.usuarios
    if (s.perfil === 'ENGENHEIRO' || s.perfil === 'FINANCEIRO') return db.usuarios.map((u) => ({ ...u, token_acesso: undefined }))
    throw negado()
  },

  async criarUsuario(dados: { nome: string; email: string; perfil: UsuarioSistema['perfil'] }) {
    await escrita()
    exigir('GESTOR')
    const db = carregarDB()
    if (dados.nome.trim().length < 3) throw new DemoError(400, 'Informe o nome completo.')
    const u: UsuarioSistema = {
      id: uid('u'),
      empresa_id: db.empresa.id,
      nome: dados.nome.trim(),
      email: dados.email.trim(),
      perfil: dados.perfil,
      token_acesso: dados.perfil === 'ENGENHEIRO' ? `ENG-${Math.floor(10000 + Math.random() * 89999)}` : undefined,
      ultimo_acesso: '',
    }
    db.usuarios.push(u)
    salvarDB()
    return u
  },

  async regenerarToken(id: string) {
    await escrita()
    exigir('GESTOR')
    const db = carregarDB()
    const u = db.usuarios.find((x) => x.id === id)
    if (!u) throw naoEncontrado('Usuário')
    u.token_acesso = `ENG-${Math.floor(10000 + Math.random() * 89999)}`
    salvarDB()
    return u
  },

  // ── Funcionários ───────────────────────────────────────────────────────────
  async listFuncionarios() {
    await leitura()
    const s = sessao()
    if (s.perfil === 'COMPRAS' || s.perfil === 'FUNCIONARIO') throw negado()
    const db = carregarDB()
    const escopo = idsObrasEscopo(db, s)
    const hoje = hojeISO()
    return db.funcionarios
      .filter((f) => s.perfil !== 'ENGENHEIRO' || f.obra_ids.some((id) => escopo.has(id)))
      .map((f) => {
        const ativas = db.medicoes.filter((m) => m.funcionario_id === f.id && entraNoPagamento(m))
        const pags = db.pagamentos.filter((p) => p.funcionario_id === f.id)
        return {
          ...f,
          obras: db.obras.filter((o) => f.obra_ids.includes(o.id)).map((o) => ({ id: o.id, nome: o.nome })),
          producao_30d: soma(ativas.filter((m) => entre(m.data, addDays(hoje, -29), hoje)).map((m) => m.valor_calculado)),
          a_receber: soma([
            ...pags.filter((p) => p.status === 'pendente').map((p) => p.valor_total),
            ...ativas.filter((m) => !pagamentoQueCobre(db, m)).map((m) => m.valor_calculado),
          ]),
          ultima_medicao: ativas.length ? ativas.reduce((a, b) => (a.data > b.data ? a : b)).data : undefined,
        }
      })
  },

  async getFuncionario(id: string) {
    await leitura()
    const s = sessao()
    const db = carregarDB()
    const f = garantirFuncionarioVisivel(db, s, id)
    const meds = db.medicoes.filter((m) => m.funcionario_id === id)
    const ativas = meds.filter(entraNoPagamento)
    const pags = db.pagamentos.filter((p) => p.funcionario_id === id).sort((a, b) => (a.periodo_fim < b.periodo_fim ? 1 : -1))
    const hoje = hojeISO()
    const mesIni = toISODate(new Date(parseISODate(hoje).getFullYear(), parseISODate(hoje).getMonth(), 1))
    const porServico = new Map<string, { servico: string; unidade: UnidadeMedida; quantidade: number; valor: number }>()
    for (const m of ativas) {
      const sv = db.servicos.find((x) => x.id === m.servico_id)!
      const atual = porServico.get(sv.nome) ?? { servico: sv.nome, unidade: sv.unidade_medida, quantidade: 0, valor: 0 }
      atual.quantidade += m.quantidade
      atual.valor += m.valor_calculado
      porServico.set(sv.nome, atual)
    }
    return {
      ...f,
      obras: db.obras.filter((o) => f.obra_ids.includes(o.id)).map((o) => ({ id: o.id, nome: o.nome, codigo: o.codigo, status: o.status })),
      producao_total: soma(ativas.map((m) => m.valor_calculado)),
      producao_mes: soma(ativas.filter((m) => entre(m.data, mesIni, hoje)).map((m) => m.valor_calculado)),
      em_aberto: soma(ativas.filter((m) => !pagamentoQueCobre(db, m)).map((m) => m.valor_calculado)),
      pendente_aprovacao: soma(meds.filter((m) => m.status === 'pendente_aprovacao').map((m) => m.valor_calculado)),
      pagamento_pendente: soma(pags.filter((p) => p.status === 'pendente').map((p) => p.valor_total)),
      recebido: soma(pags.filter((p) => p.status === 'realizado').map((p) => p.valor_total)),
      serie: serieSemanal(meds, 10),
      por_servico: Array.from(porServico.values()).map((x) => ({ ...x, valor: Math.round(x.valor * 100) / 100 })).sort((a, b) => b.valor - a.valor),
      medicoes: [...meds].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map((m) => viewMedicao(db, m)),
      pagamentos: pags.map((p) => ({ ...p, obra_nome: db.obras.find((o) => o.id === p.obra_id)?.nome ?? '' })),
    }
  },

  async salvarFuncionario(dados: { id?: string; nome: string; funcao: string; telefone: string; obra_ids: string[]; tipo_pagamento: Funcionario['tipo_pagamento']; ativo?: boolean }) {
    await escrita()
    exigir('GESTOR')
    const db = carregarDB()
    if (dados.nome.trim().length < 3) throw new DemoError(400, 'Informe o nome completo do funcionário.')
    if (dados.obra_ids.length === 0) throw new DemoError(400, 'Vincule o funcionário a pelo menos uma obra.')
    const { id, ...campos } = dados
    if (id) {
      const f = db.funcionarios.find((x) => x.id === id)
      if (!f) throw naoEncontrado('Funcionário')
      Object.assign(f, dados)
      registrarAtividade(db, { tipo: 'funcionario', descricao: `Cadastro de ${f.nome} atualizado`, autor: sessao().nome, href: `/funcionarios/${f.id}` })
      salvarDB()
      return f
    }
    const novo: Funcionario = {
      ativo: true,
      ...campos,
      id: uid('func'),
      empresa_id: db.empresa.id,
      cpf_final: '***.***.000-00',
      token_acesso: `FUN-${Math.floor(10000 + Math.random() * 89999)}`,
      admissao: hojeISO(),
      created_at: agoraISO(),
    }
    db.funcionarios.unshift(novo)
    registrarAtividade(db, { tipo: 'funcionario', descricao: `${novo.nome} cadastrado(a) como ${novo.funcao.toLowerCase()}`, autor: sessao().nome, href: `/funcionarios/${novo.id}` })
    salvarDB()
    return novo
  },

  // ── Serviços ───────────────────────────────────────────────────────────────
  async listServicos(obraId?: string) {
    await leitura()
    const s = sessao()
    if (s.perfil === 'COMPRAS' || s.perfil === 'FUNCIONARIO') throw negado()
    const db = carregarDB()
    const escopo = idsObrasEscopo(db, s)
    return db.servicos
      .filter((sv) => escopo.has(sv.obra_id) && (!obraId || sv.obra_id === obraId))
      .map((sv) => {
        const meds = db.medicoes.filter((m) => m.servico_id === sv.id && entraNoPagamento(m))
        const precos = db.precos.filter((p) => p.servico_id === sv.id)
        return {
          ...sv,
          obra_nome: db.obras.find((o) => o.id === sv.obra_id)?.nome ?? '',
          executado: soma(meds.map((m) => m.quantidade)),
          medicoes: meds.length,
          reajustes: precos.length - 1,
        }
      })
  },

  async getServico(id: string) {
    await leitura()
    const s = sessao()
    if (s.perfil === 'COMPRAS' || s.perfil === 'FUNCIONARIO') throw negado()
    const db = carregarDB()
    const sv = db.servicos.find((x) => x.id === id)
    if (!sv) throw naoEncontrado('Serviço')
    if (!idsObrasEscopo(db, s).has(sv.obra_id)) throw negado()
    const meds = db.medicoes.filter((m) => m.servico_id === id)
    const ativas = meds.filter(entraNoPagamento)
    const porPreco = new Map<number, { valor_unitario: number; medicoes: number; quantidade: number; valor: number }>()
    for (const m of ativas) {
      const a = porPreco.get(m.valor_unitario) ?? { valor_unitario: m.valor_unitario, medicoes: 0, quantidade: 0, valor: 0 }
      a.medicoes++
      a.quantidade += m.quantidade
      a.valor += m.valor_calculado
      porPreco.set(m.valor_unitario, a)
    }
    return {
      ...sv,
      obra_nome: db.obras.find((o) => o.id === sv.obra_id)?.nome ?? '',
      precos: db.precos.filter((p) => p.servico_id === id).sort((a, b) => (a.vigente_desde < b.vigente_desde ? 1 : -1)).map((p) => ({ ...p, alterado_por_nome: nomeUsuario(db, p.alterado_por) })),
      executado: soma(ativas.map((m) => m.quantidade)),
      valor_produzido: soma(ativas.map((m) => m.valor_calculado)),
      por_preco: Array.from(porPreco.values()).map((x) => ({ ...x, valor: Math.round(x.valor * 100) / 100, quantidade: Math.round(x.quantidade * 100) / 100 })),
      ultimas: [...meds].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 8).map((m) => viewMedicao(db, m)),
    }
  },

  async criarServico(dados: { obra_id: string; nome: string; categoria: string; unidade_medida: UnidadeMedida; valor_pagamento: number; valor_cobranca: number; quantidade_prevista: number }) {
    await escrita()
    const s = exigir('GESTOR')
    const db = carregarDB()
    if (dados.nome.trim().length < 3) throw new DemoError(400, 'Informe o nome do serviço.')
    if (!(dados.valor_pagamento > 0)) throw new DemoError(400, 'O preço pago ao funcionário deve ser maior que zero.')
    const sv: Servico = { id: uid('srv'), tipo_cobranca: 'empreitada', ativo: true, created_at: agoraISO(), ...dados }
    db.servicos.push(sv)
    db.precos.push({ id: uid('preco'), servico_id: sv.id, valor_pagamento: sv.valor_pagamento, valor_cobranca: sv.valor_cobranca, vigente_desde: hojeISO(), alterado_por: s.id, motivo: 'Preço inicial.' })
    registrarAtividade(db, { tipo: 'servico', descricao: `Serviço "${sv.nome}" cadastrado`, autor: s.nome, href: `/servicos/${sv.id}` })
    salvarDB()
    return sv
  },

  /** Novo preço vale só para medições registradas a partir de agora (RN-001). */
  async alterarPreco(id: string, dados: { valor_pagamento: number; valor_cobranca: number; motivo: string }) {
    await escrita()
    const s = exigir('GESTOR')
    const db = carregarDB()
    const sv = db.servicos.find((x) => x.id === id)
    if (!sv) throw naoEncontrado('Serviço')
    if (!(dados.valor_pagamento > 0)) throw new DemoError(400, 'Informe um preço válido.')
    if (!motivoValido(dados.motivo)) throw new DemoError(400, `Descreva o motivo do reajuste (mínimo ${MOTIVO_MIN} caracteres).`)
    sv.valor_pagamento = dados.valor_pagamento
    sv.valor_cobranca = dados.valor_cobranca
    db.precos.push({ id: uid('preco'), servico_id: id, valor_pagamento: dados.valor_pagamento, valor_cobranca: dados.valor_cobranca, vigente_desde: hojeISO(), alterado_por: s.id, motivo: dados.motivo.trim() })
    registrarAtividade(db, { tipo: 'servico', descricao: `Preço de "${sv.nome}" reajustado`, autor: s.nome, href: `/servicos/${sv.id}` })
    salvarDB()
    return sv
  },

  async alternarServicoAtivo(id: string) {
    await escrita()
    exigir('GESTOR')
    const db = carregarDB()
    const sv = db.servicos.find((x) => x.id === id)
    if (!sv) throw naoEncontrado('Serviço')
    sv.ativo = !sv.ativo
    salvarDB()
    return sv
  },

  // ── Medições ───────────────────────────────────────────────────────────────
  async listMedicoes(filtro: { obra_id?: string; funcionario_id?: string } = {}) {
    await leitura()
    const s = sessao()
    if (s.perfil === 'COMPRAS') throw negado('O perfil Compras não acessa medições.')
    const db = carregarDB()
    const escopo = idsObrasEscopo(db, s)
    return db.medicoes
      .filter((m) => escopo.has(m.obra_id))
      .filter((m) => s.perfil !== 'FUNCIONARIO' || m.funcionario_id === s.id)
      .filter((m) => !filtro.obra_id || m.obra_id === filtro.obra_id)
      .filter((m) => !filtro.funcionario_id || m.funcionario_id === filtro.funcionario_id)
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
      .map((m) => viewMedicao(db, m))
  },

  async getMedicao(id: string) {
    await leitura()
    const s = sessao()
    if (s.perfil === 'COMPRAS') throw negado('O perfil Compras não acessa medições.')
    const db = carregarDB()
    const m = db.medicoes.find((x) => x.id === id)
    if (!m) throw naoEncontrado('Medição')
    if (!idsObrasEscopo(db, s).has(m.obra_id)) throw negado()
    if (s.perfil === 'FUNCIONARIO' && m.funcionario_id !== s.id) throw negado('Você só pode ver as suas próprias medições.')
    // cadeia completa de correções (original → substituta → ...)
    const cadeia: Medicao[] = []
    let raiz = m
    while (raiz.substitui_id) {
      const ant = db.medicoes.find((x) => x.id === raiz.substitui_id)
      if (!ant) break
      raiz = ant
    }
    let atual: Medicao | undefined = raiz
    while (atual) {
      cadeia.push(atual)
      atual = atual.substituida_por_id ? db.medicoes.find((x) => x.id === atual!.substituida_por_id) : undefined
    }
    const ids = new Set(cadeia.map((x) => x.id))
    return {
      medicao: viewMedicao(db, m),
      cadeia: cadeia.map((x) => viewMedicao(db, x)),
      historico: db.historico
        .filter((h) => ids.has(h.medicao_id))
        .sort((a, b) => (a.data_alteracao < b.data_alteracao ? 1 : -1))
        .map((h) => ({ ...h, alterado_por_nome: nomeUsuario(db, h.alterado_por), medicao_numero: db.medicoes.find((x) => x.id === h.medicao_id)?.numero })),
    }
  },

  async criarMedicao(dados: { obra_id: string; funcionario_id: string; servico_id: string; quantidade: number; data: string; observacao?: string }) {
    await escrita()
    const s = exigir('GESTOR', 'ENGENHEIRO')
    const db = carregarDB()
    if (!idsObrasEscopo(db, s).has(dados.obra_id)) throw negado('Você só registra medições nas obras vinculadas a você.')
    const f = db.funcionarios.find((x) => x.id === dados.funcionario_id)
    if (!f || !f.ativo || !f.obra_ids.includes(dados.obra_id)) throw new DemoError(400, 'Funcionário não encontrado, inativo ou fora desta obra.')
    const sv = db.servicos.find((x) => x.id === dados.servico_id && x.obra_id === dados.obra_id)
    if (!sv) throw new DemoError(400, 'Serviço não encontrado nesta obra.')
    if (!sv.ativo) throw new DemoError(400, 'Serviço inativo. Não é possível registrar medição.')
    if (!(dados.quantidade > 0)) throw new DemoError(400, 'A quantidade deve ser maior que zero.')
    if (dados.data > hojeISO()) throw new DemoError(400, 'A data de execução não pode estar no futuro.')
    const numero = Math.max(...db.medicoes.map((x) => x.numero)) + 1
    const status: StatusMedicao = s.perfil === 'GESTOR' ? 'ativa' : 'pendente_aprovacao' // RN-005
    const m: Medicao = {
      id: `med-${numero}`,
      numero,
      obra_id: dados.obra_id,
      funcionario_id: dados.funcionario_id,
      servico_id: dados.servico_id,
      quantidade: dados.quantidade,
      valor_unitario: sv.valor_pagamento,
      valor_calculado: calcularValor(dados.quantidade, sv.valor_pagamento),
      valor_cobranca_calculado: calcularValor(dados.quantidade, sv.valor_cobranca),
      data: dados.data,
      medido_por: s.id,
      status,
      observacao: dados.observacao?.trim() || undefined,
      created_at: agoraISO(),
    }
    db.medicoes.push(m)
    registrarHistorico(db, { medicao_id: m.id, alterado_por: s.id, acao: 'criada', campo_alterado: 'status', valor_anterior: '', valor_novo: status, motivo: s.perfil === 'GESTOR' ? 'Registrada pelo gestor (entra ativa).' : 'Registrada em campo pelo engenheiro.' })
    registrarAtividade(db, { tipo: 'medicao', descricao: `${f.nome.split(' ')[0]}: ${dados.quantidade.toLocaleString('pt-BR')} de ${sv.nome.toLowerCase()}`, autor: s.nome, href: `/medicoes/${m.id}` })
    salvarDB()
    return viewMedicao(db, m)
  },

  /** RN-003 — a original fica `corrigida` e uma NOVA medição a substitui. Nada é apagado. */
  async corrigirMedicao(id: string, dados: { quantidade: number; motivo: string }) {
    await escrita()
    const s = exigir('GESTOR', 'ENGENHEIRO')
    const db = carregarDB()
    const orig = db.medicoes.find((x) => x.id === id)
    if (!orig) throw naoEncontrado('Medição')
    if (!idsObrasEscopo(db, s).has(orig.obra_id)) throw negado()
    if (!podeCorrigir(orig)) throw new DemoError(409, `Medição ${orig.status === 'corrigida' ? 'já corrigida. Corrija a medição substituta.' : 'cancelada não pode ser corrigida.'}`)
    const pag = pagamentoQueCobre(db, orig)
    if (pag) throw new DemoError(409, 'Esta medição já entrou em um fechamento. O ajuste deve ser lançado no próximo período.')
    if (!motivoValido(dados.motivo)) throw new DemoError(400, `O motivo da correção é obrigatório (mínimo ${MOTIVO_MIN} caracteres).`)
    if (!(dados.quantidade > 0)) throw new DemoError(400, 'A quantidade corrigida deve ser maior que zero.')
    if (dados.quantidade === orig.quantidade) throw new DemoError(400, 'A quantidade corrigida é igual à original.')
    const numero = Math.max(...db.medicoes.map((x) => x.numero)) + 1
    const nova: Medicao = {
      ...orig,
      id: `med-${numero}`,
      numero,
      quantidade: dados.quantidade,
      // mantém o preço unitário da original: correção não aplica reajuste retroativo
      valor_calculado: calcularValor(dados.quantidade, orig.valor_unitario),
      valor_cobranca_calculado: calcularValor(dados.quantidade, orig.valor_cobranca_calculado / orig.quantidade),
      status: s.perfil === 'GESTOR' ? 'ativa' : 'pendente_aprovacao',
      medido_por: s.id,
      aprovado_por: undefined,
      substitui_id: orig.id,
      substituida_por_id: undefined,
      created_at: agoraISO(),
    }
    orig.status = 'corrigida'
    orig.substituida_por_id = nova.id
    db.medicoes.push(nova)
    registrarHistorico(db, { medicao_id: orig.id, alterado_por: s.id, acao: 'corrigida', campo_alterado: 'quantidade', valor_anterior: String(orig.quantidade), valor_novo: String(dados.quantidade), motivo: dados.motivo.trim() })
    registrarHistorico(db, { medicao_id: nova.id, alterado_por: s.id, acao: 'substituta', campo_alterado: 'substitui_id', valor_anterior: orig.id, valor_novo: nova.id, motivo: dados.motivo.trim() })
    registrarAtividade(db, { tipo: 'correcao', descricao: `Medição #${orig.numero} corrigida pela #${nova.numero}`, autor: s.nome, href: `/medicoes/${nova.id}` })
    salvarDB()
    return viewMedicao(db, nova)
  },

  async cancelarMedicao(id: string, motivo: string) {
    await escrita()
    const s = exigir('GESTOR')
    const db = carregarDB()
    const m = db.medicoes.find((x) => x.id === id)
    if (!m) throw naoEncontrado('Medição')
    if (!podeCancelar(m)) throw new DemoError(409, 'Somente medições ativas ou pendentes podem ser canceladas.')
    if (pagamentoQueCobre(db, m)) throw new DemoError(409, 'Esta medição já entrou em um fechamento. O ajuste deve ser lançado no próximo período.')
    if (!motivoValido(motivo)) throw new DemoError(400, `O motivo é obrigatório (mínimo ${MOTIVO_MIN} caracteres).`)
    const anterior = m.status
    m.status = 'cancelada'
    registrarHistorico(db, { medicao_id: m.id, alterado_por: s.id, acao: 'cancelada', campo_alterado: 'status', valor_anterior: anterior, valor_novo: 'cancelada', motivo: motivo.trim() })
    registrarAtividade(db, { tipo: 'medicao', descricao: `Medição #${m.numero} cancelada`, autor: s.nome, href: `/medicoes/${m.id}` })
    salvarDB()
    return viewMedicao(db, m)
  },

  // ── Aprovações ─────────────────────────────────────────────────────────────
  async listAprovacoes() {
    await leitura()
    exigir('GESTOR')
    const db = carregarDB()
    const pendentes = db.medicoes.filter((m) => m.status === 'pendente_aprovacao').sort((a, b) => (a.created_at < b.created_at ? -1 : 1)).map((m) => viewMedicao(db, m))
    const decisoes = db.historico
      .filter((h) => h.acao === 'aprovada' || h.acao === 'rejeitada')
      .sort((a, b) => (a.data_alteracao < b.data_alteracao ? 1 : -1))
      .slice(0, 40)
      .map((h) => {
        const m = db.medicoes.find((x) => x.id === h.medicao_id)!
        return { ...h, alterado_por_nome: nomeUsuario(db, h.alterado_por), medicao: viewMedicao(db, m) }
      })
    return { pendentes, decisoes }
  },

  async aprovarMedicao(id: string, observacao?: string) {
    await escrita()
    const s = exigir('GESTOR')
    const db = carregarDB()
    const m = db.medicoes.find((x) => x.id === id)
    if (!m) throw naoEncontrado('Medição')
    if (m.status !== 'pendente_aprovacao') throw new DemoError(409, 'Esta medição não está mais pendente.')
    m.status = 'ativa'
    m.aprovado_por = s.id
    registrarHistorico(db, { medicao_id: m.id, alterado_por: s.id, acao: 'aprovada', campo_alterado: 'status', valor_anterior: 'pendente_aprovacao', valor_novo: 'ativa', motivo: observacao?.trim() || 'Aprovada sem observações.' })
    registrarAtividade(db, { tipo: 'aprovacao', descricao: `Medição #${m.numero} aprovada`, autor: s.nome, href: `/medicoes/${m.id}` })
    salvarDB()
    return viewMedicao(db, m)
  },

  async rejeitarMedicao(id: string, motivo: string) {
    await escrita()
    const s = exigir('GESTOR')
    const db = carregarDB()
    const m = db.medicoes.find((x) => x.id === id)
    if (!m) throw naoEncontrado('Medição')
    if (m.status !== 'pendente_aprovacao') throw new DemoError(409, 'Esta medição não está mais pendente.')
    if (!motivoValido(motivo)) throw new DemoError(400, `Explique o motivo da rejeição (mínimo ${MOTIVO_MIN} caracteres).`)
    m.status = 'cancelada'
    registrarHistorico(db, { medicao_id: m.id, alterado_por: s.id, acao: 'rejeitada', campo_alterado: 'status', valor_anterior: 'pendente_aprovacao', valor_novo: 'cancelada', motivo: `Medição rejeitada: ${motivo.trim()}` })
    registrarAtividade(db, { tipo: 'aprovacao', descricao: `Medição #${m.numero} rejeitada`, autor: s.nome, href: `/medicoes/${m.id}` })
    salvarDB()
    return viewMedicao(db, m)
  },

  // ── Financeiro ─────────────────────────────────────────────────────────────
  async getFinanceiro(periodicidade: Periodicidade) {
    await leitura()
    exigir('GESTOR', 'FINANCEIRO')
    const db = carregarDB()
    const hoje = hojeISO()
    const per = periodoQueContem(hoje, periodicidade)
    const ativas = db.medicoes.filter(entraNoPagamento)
    const pend = db.pagamentos.filter((p) => p.status === 'pendente')
    const realizados = db.pagamentos.filter((p) => p.status === 'realizado')
    const mensal: Array<{ mes: string; rotulo: string; pago: number; producao: number }> = []
    const base = parseISODate(hoje)
    const NOMES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
    for (let i = 3; i >= 0; i--) {
      const ini = toISODate(new Date(base.getFullYear(), base.getMonth() - i, 1))
      const fim = toISODate(new Date(base.getFullYear(), base.getMonth() - i + 1, 0))
      mensal.push({
        mes: ini,
        rotulo: NOMES[parseISODate(ini).getMonth()],
        pago: soma(realizados.filter((p) => p.data_pagamento && entre(p.data_pagamento, ini, fim)).map((p) => p.valor_total)),
        producao: soma(ativas.filter((m) => entre(m.data, ini, fim)).map((m) => m.valor_calculado)),
      })
    }
    const porObra = db.obras.filter((o) => o.status !== 'encerrada').map((o) => {
      const doPer = ativas.filter((m) => m.obra_id === o.id && entre(m.data, per.inicio, per.fim))
      return {
        obra_id: o.id,
        obra: o.nome,
        periodicidade: o.periodicidade,
        producao_periodo: soma(doPer.map((m) => m.valor_calculado)),
        pendente: soma(pend.filter((p) => p.obra_id === o.id).map((p) => p.valor_total)),
        em_aberto: soma(ativas.filter((m) => m.obra_id === o.id && !pagamentoQueCobre(db, m)).map((m) => m.valor_calculado)),
      }
    })
    return {
      periodo: per,
      producao_periodo: soma(ativas.filter((m) => entre(m.data, per.inicio, per.fim)).map((m) => m.valor_calculado)),
      em_aberto: soma(ativas.filter((m) => !pagamentoQueCobre(db, m)).map((m) => m.valor_calculado)),
      pendente_valor: soma(pend.map((p) => p.valor_total)),
      pendente_qtd: pend.length,
      pago_30d: soma(realizados.filter((p) => p.data_pagamento && entre(p.data_pagamento, addDays(hoje, -29), hoje)).map((p) => p.valor_total)),
      aguardando_aprovacao: soma(db.medicoes.filter((m) => m.status === 'pendente_aprovacao').map((m) => m.valor_calculado)),
      mensal,
      por_obra: porObra,
      proximos: pend.sort((a, b) => b.valor_total - a.valor_total).slice(0, 6).map((p) => ({ ...p, funcionario_nome: db.funcionarios.find((f) => f.id === p.funcionario_id)?.nome ?? '', obra_nome: db.obras.find((o) => o.id === p.obra_id)?.nome ?? '' })),
      ultimos_fechamentos: db.fechamentos.slice(0, 4),
    }
  },

  /** RN-060 a RN-064 — análise financeira e rentabilidade. Dados FICTÍCIOS da demonstração. */
  async getAnaliseFinanceira(filtro: FiltroAnaliseFinanceira) {
    await leitura()
    exigir('GESTOR', 'FINANCEIRO')
    const db = carregarDB()
    try {
      return calcularAnaliseFinanceira(
        {
          origem: 'demonstracao',
          empresa: { id: db.empresa.id, nome: db.empresa.nome },
          obras: db.obras,
          funcionarios: db.funcionarios,
          servicos: db.servicos,
          medicoes: db.medicoes,
          pagamentos: db.pagamentos,
          ...gerarFinanceiroFicticio(db, hojeISO()),
        },
        filtro,
      )
    } catch (e) {
      if (e instanceof FiltroInvalidoError) throw new DemoError(400, e.message)
      throw e
    }
  },

  /** RN-069 a RN-071 — rentabilidade da produção por funcionário. Dados FICTÍCIOS da demonstração. */
  async getRentabilidadeProducao(filtro: FiltroRentabilidadeProducao) {
    await leitura()
    exigir('GESTOR', 'FINANCEIRO')
    const db = carregarDB()
    try {
      return calcularRentabilidadeProducao(
        {
          origem: 'demonstracao',
          empresa: { id: db.empresa.id, nome: db.empresa.nome },
          obras: db.obras,
          funcionarios: db.funcionarios,
          servicos: db.servicos,
          medicoes: db.medicoes,
          pagamentos: db.pagamentos,
          usuarios: db.usuarios.map((u) => ({ id: u.id, nome: u.nome })),
          hoje: hojeISO(),
        },
        filtro,
      )
    } catch (e) {
      if (e instanceof FiltroInvalidoError) throw new DemoError(400, e.message)
      throw e
    }
  },

  /** Folha: valores por funcionário num período (sem gerar pagamento). */
  async getFolha(inicio: string, fim: string) {
    await leitura()
    exigir('GESTOR', 'FINANCEIRO')
    const db = carregarDB()
    const linhas = db.funcionarios.map((f) => {
      const meds = db.medicoes.filter((m) => m.funcionario_id === f.id && entre(m.data, inicio, fim))
      const ativas = meds.filter(entraNoPagamento)
      const pags = db.pagamentos.filter((p) => p.funcionario_id === f.id && p.periodo_inicio >= inicio && p.periodo_fim <= fim)
      const porObra = f.obra_ids.map((oid) => ({
        obra_id: oid,
        obra: db.obras.find((o) => o.id === oid)?.nome ?? '',
        valor: soma(ativas.filter((m) => m.obra_id === oid).map((m) => m.valor_calculado)),
      })).filter((x) => x.valor > 0)
      return {
        funcionario_id: f.id,
        nome: f.nome,
        funcao: f.funcao,
        ativo: f.ativo,
        medicoes: ativas.length,
        producao: soma(ativas.map((m) => m.valor_calculado)),
        aguardando_aprovacao: soma(meds.filter((m) => m.status === 'pendente_aprovacao').map((m) => m.valor_calculado)),
        pago: soma(pags.filter((p) => p.status === 'realizado').map((p) => p.valor_total)),
        pendente: soma(pags.filter((p) => p.status === 'pendente').map((p) => p.valor_total)),
        em_aberto: soma(ativas.filter((m) => !pagamentoQueCobre(db, m)).map((m) => m.valor_calculado)),
        por_obra: porObra,
      }
    }).filter((l) => l.producao > 0 || l.aguardando_aprovacao > 0)
    return { inicio, fim, rotulo: rotuloPeriodo(inicio, fim), linhas: linhas.sort((a, b) => b.producao - a.producao) }
  },

  async listPagamentos(filtro: { funcionario_id?: string } = {}) {
    await leitura()
    const s = sessao()
    if (s.perfil === 'COMPRAS' || s.perfil === 'ENGENHEIRO') throw negado()
    if (s.perfil === 'FUNCIONARIO' && filtro.funcionario_id !== s.id) throw negado('Você só pode ver os seus próprios pagamentos.')
    const db = carregarDB()
    return db.pagamentos
      .filter((p) => !filtro.funcionario_id || p.funcionario_id === filtro.funcionario_id)
      .sort((a, b) => (a.periodo_fim < b.periodo_fim ? 1 : a.periodo_fim > b.periodo_fim ? -1 : b.valor_total - a.valor_total))
      .map((p) => ({
        ...p,
        funcionario_nome: db.funcionarios.find((f) => f.id === p.funcionario_id)?.nome ?? '',
        funcionario_funcao: db.funcionarios.find((f) => f.id === p.funcionario_id)?.funcao ?? '',
        obra_nome: db.obras.find((o) => o.id === p.obra_id)?.nome ?? '',
        pago_por_nome: nomeUsuario(db, p.pago_por),
        fechamento_codigo: db.fechamentos.find((f) => f.id === p.fechamento_id)?.codigo,
      }))
  },

  /** RN-011 — depois de realizado, não volta atrás. */
  async realizarPagamento(id: string, dados: { forma_pagamento: string; data_pagamento: string; observacao?: string }) {
    await escrita()
    const s = exigir('GESTOR', 'FINANCEIRO')
    const db = carregarDB()
    const p = db.pagamentos.find((x) => x.id === id)
    if (!p) throw naoEncontrado('Pagamento')
    if (p.status !== 'pendente') throw new DemoError(409, 'Pagamento realizado ou cancelado não pode ser alterado.')
    p.status = 'realizado'
    p.forma_pagamento = dados.forma_pagamento
    p.data_pagamento = dados.data_pagamento
    p.pago_por = s.id
    p.observacao = dados.observacao?.trim() || undefined
    const f = db.funcionarios.find((x) => x.id === p.funcionario_id)
    registrarAtividade(db, { tipo: 'pagamento', descricao: `Pagamento de ${f?.nome.split(' ')[0]} marcado como realizado`, autor: s.nome, href: '/financeiro/pagamentos' })
    salvarDB()
    return p
  },

  async cancelarPagamento(id: string, motivo: string) {
    await escrita()
    const s = exigir('GESTOR', 'FINANCEIRO')
    const db = carregarDB()
    const p = db.pagamentos.find((x) => x.id === id)
    if (!p) throw naoEncontrado('Pagamento')
    if (p.status !== 'pendente') throw new DemoError(409, 'Somente pagamentos pendentes podem ser cancelados.')
    if (!motivoValido(motivo)) throw new DemoError(400, `Informe o motivo (mínimo ${MOTIVO_MIN} caracteres).`)
    p.status = 'cancelado'
    p.observacao = motivo.trim()
    registrarAtividade(db, { tipo: 'pagamento', descricao: 'Pagamento pendente cancelado. Medições voltam para o próximo fechamento.', autor: s.nome, href: '/financeiro/pagamentos' })
    salvarDB()
    return p
  },

  // ── Fechamento de período ──────────────────────────────────────────────────
  async previewFechamento(inicio: string, fim: string, obraIds: string[]) {
    await leitura()
    exigir('GESTOR', 'FINANCEIRO')
    const db = carregarDB()
    const doPeriodo = db.medicoes.filter((m) => obraIds.includes(m.obra_id) && entre(m.data, inicio, fim))
    const elegiveis = doPeriodo.filter((m) => entraNoPagamento(m) && !pagamentoQueCobre(db, m))
    const jaFechadas = doPeriodo.filter((m) => entraNoPagamento(m) && pagamentoQueCobre(db, m))
    const chave = (m: Medicao) => `${m.funcionario_id}|${m.obra_id}`
    const grupos = new Map<string, Medicao[]>()
    for (const m of elegiveis) grupos.set(chave(m), [...(grupos.get(chave(m)) ?? []), m])
    const linhas = Array.from(grupos.entries()).map(([k, meds]) => {
      const [fid, oid] = k.split('|')
      const f = db.funcionarios.find((x) => x.id === fid)!
      const porServico = new Map<string, { servico: string; unidade: UnidadeMedida; quantidade: number; valor: number }>()
      for (const m of meds) {
        const sv = db.servicos.find((x) => x.id === m.servico_id)!
        const a = porServico.get(sv.id) ?? { servico: sv.nome, unidade: sv.unidade_medida, quantidade: 0, valor: 0 }
        a.quantidade += m.quantidade
        a.valor += m.valor_calculado
        porServico.set(sv.id, a)
      }
      return {
        chave: k,
        funcionario_id: fid,
        nome: f.nome,
        funcao: f.funcao,
        obra_id: oid,
        obra: db.obras.find((o) => o.id === oid)?.nome ?? '',
        medicoes: meds.length,
        valor: soma(meds.map((m) => m.valor_calculado)),
        servicos: Array.from(porServico.values()).map((x) => ({ ...x, quantidade: Math.round(x.quantidade * 100) / 100, valor: Math.round(x.valor * 100) / 100 })),
      }
    }).sort((a, b) => b.valor - a.valor)
    const pendAprov = doPeriodo.filter((m) => m.status === 'pendente_aprovacao')
    return {
      inicio,
      fim,
      rotulo: rotuloPeriodo(inicio, fim),
      linhas,
      total: soma(linhas.map((l) => l.valor)),
      total_medicoes: elegiveis.length,
      funcionarios: new Set(linhas.map((l) => l.funcionario_id)).size,
      avisos: {
        pendentes_aprovacao: pendAprov.length,
        pendentes_aprovacao_valor: soma(pendAprov.map((m) => m.valor_calculado)),
        ja_fechadas: jaFechadas.length,
        corrigidas_ou_canceladas: doPeriodo.filter((m) => m.status === 'corrigida' || m.status === 'cancelada').length,
      },
    }
  },

  async confirmarFechamento(dados: { inicio: string; fim: string; obra_ids: string[]; periodicidade: Periodicidade; excluir?: string[] }) {
    const preview = await demoRepository.previewFechamento(dados.inicio, dados.fim, dados.obra_ids)
    await escrita()
    const s = exigir('GESTOR', 'FINANCEIRO')
    const db = carregarDB()
    const linhas = preview.linhas.filter((l) => !dados.excluir?.includes(l.chave))
    if (linhas.length === 0) throw new DemoError(400, 'Não há valores a fechar neste período para as obras selecionadas.')
    const seq = Math.max(40, ...db.fechamentos.map((x) => Number(x.codigo.replace(/\D/g, '')) || 0)) + 1
    const fech: Fechamento = {
      id: uid('fech'),
      codigo: `FCH-${String(seq).padStart(4, '0')}`,
      periodicidade: dados.periodicidade,
      periodo_inicio: dados.inicio,
      periodo_fim: dados.fim,
      obra_ids: Array.from(new Set(linhas.map((l) => l.obra_id))),
      total_medicoes: linhas.reduce((a, l) => a + l.medicoes, 0),
      total_funcionarios: new Set(linhas.map((l) => l.funcionario_id)).size,
      valor_total: soma(linhas.map((l) => l.valor)),
      fechado_por: s.id,
      fechado_em: agoraISO(),
      pagamento_ids: [],
    }
    for (const l of linhas) {
      const p: Pagamento = {
        id: uid('pag'),
        obra_id: l.obra_id,
        funcionario_id: l.funcionario_id,
        fechamento_id: fech.id,
        periodo_inicio: dados.inicio,
        periodo_fim: dados.fim,
        valor_total: l.valor,
        total_medicoes: l.medicoes,
        status: 'pendente',
        created_at: fech.fechado_em,
      }
      db.pagamentos.push(p)
      fech.pagamento_ids.push(p.id)
    }
    db.fechamentos.unshift(fech)
    registrarAtividade(db, { tipo: 'fechamento', descricao: `Fechamento ${fech.codigo} gerado (${fech.total_funcionarios} funcionários)`, autor: s.nome, href: `/fechamento/${fech.id}` })
    salvarDB()
    return fech
  },

  async listFechamentos() {
    await leitura()
    exigir('GESTOR', 'FINANCEIRO')
    const db = carregarDB()
    return db.fechamentos.map((f) => {
      const pags = db.pagamentos.filter((p) => p.fechamento_id === f.id)
      return {
        ...f,
        fechado_por_nome: nomeUsuario(db, f.fechado_por),
        obras: f.obra_ids.map((id) => db.obras.find((o) => o.id === id)?.nome ?? ''),
        pagos: pags.filter((p) => p.status === 'realizado').length,
        pendentes: pags.filter((p) => p.status === 'pendente').length,
      }
    })
  },

  async getFechamento(id: string) {
    await leitura()
    exigir('GESTOR', 'FINANCEIRO')
    const db = carregarDB()
    const f = db.fechamentos.find((x) => x.id === id)
    if (!f) throw naoEncontrado('Fechamento')
    const pagamentos = db.pagamentos.filter((p) => p.fechamento_id === id).map((p) => ({
      ...p,
      funcionario_nome: db.funcionarios.find((x) => x.id === p.funcionario_id)?.nome ?? '',
      funcionario_funcao: db.funcionarios.find((x) => x.id === p.funcionario_id)?.funcao ?? '',
      obra_nome: db.obras.find((o) => o.id === p.obra_id)?.nome ?? '',
    })).sort((a, b) => b.valor_total - a.valor_total)
    return { ...f, fechado_por_nome: nomeUsuario(db, f.fechado_por), empresa: db.empresa.nome, pagamentos, obras: f.obra_ids.map((oid) => db.obras.find((o) => o.id === oid)?.nome ?? '') }
  },

  // ── Relatórios ─────────────────────────────────────────────────────────────
  async getRelatorio(filtro: { inicio: string; fim: string; obra_id?: string; funcionario_id?: string }) {
    await leitura()
    exigir('GESTOR', 'FINANCEIRO')
    const db = carregarDB()
    const meds = db.medicoes.filter((m) => entre(m.data, filtro.inicio, filtro.fim) && (!filtro.obra_id || m.obra_id === filtro.obra_id) && (!filtro.funcionario_id || m.funcionario_id === filtro.funcionario_id))
    const ativas = meds.filter(entraNoPagamento)
    const agrupar = <K extends string>(chave: (m: Medicao) => K) => {
      const mapa = new Map<K, Medicao[]>()
      for (const m of ativas) mapa.set(chave(m), [...(mapa.get(chave(m)) ?? []), m])
      return mapa
    }
    const porObra = Array.from(agrupar((m) => m.obra_id).entries()).map(([id, l]) => {
      const custo = soma(l.map((m) => m.valor_calculado))
      const receita = soma(l.map((m) => m.valor_cobranca_calculado))
      return { id, nome: db.obras.find((o) => o.id === id)?.nome ?? '', medicoes: l.length, custo, receita, margem: soma([receita, -custo]), margem_pct: receita ? Math.round(((receita - custo) / receita) * 1000) / 10 : 0 }
    }).sort((a, b) => b.custo - a.custo)
    const porFuncionario = Array.from(agrupar((m) => m.funcionario_id).entries()).map(([id, l]) => {
      const f = db.funcionarios.find((x) => x.id === id)!
      return { id, nome: f.nome, funcao: f.funcao, medicoes: l.length, valor: soma(l.map((m) => m.valor_calculado)) }
    }).sort((a, b) => b.valor - a.valor)
    const porServico = Array.from(agrupar((m) => m.servico_id).entries()).map(([id, l]) => {
      const sv = db.servicos.find((x) => x.id === id)!
      return { id, nome: sv.nome, obra: db.obras.find((o) => o.id === sv.obra_id)?.nome ?? '', categoria: sv.categoria, unidade: sv.unidade_medida, quantidade: soma(l.map((m) => m.quantidade)), valor: soma(l.map((m) => m.valor_calculado)), medicoes: l.length }
    }).sort((a, b) => b.valor - a.valor)
    const porCategoria = Array.from(new Set(porServico.map((s) => s.categoria))).map((c) => ({ categoria: c, valor: soma(porServico.filter((s) => s.categoria === c).map((s) => s.valor)) })).sort((a, b) => b.valor - a.valor)
    const dias = diffDays(filtro.fim, filtro.inicio) + 1
    const serie: Array<{ rotulo: string; valor: number }> = []
    const passo = dias > 45 ? 7 : 1
    for (let d = 0; d < dias; d += passo) {
      const ini = addDays(filtro.inicio, d)
      const fim = addDays(ini, passo - 1) > filtro.fim ? filtro.fim : addDays(ini, passo - 1)
      const dt = parseISODate(ini)
      serie.push({ rotulo: `${dt.getDate()}/${dt.getMonth() + 1}`, valor: soma(ativas.filter((m) => entre(m.data, ini, fim)).map((m) => m.valor_calculado)) })
    }
    const pagamentos = db.pagamentos.filter((p) => p.periodo_fim >= filtro.inicio && p.periodo_inicio <= filtro.fim && (!filtro.obra_id || p.obra_id === filtro.obra_id) && (!filtro.funcionario_id || p.funcionario_id === filtro.funcionario_id)).map((p) => ({
      ...p,
      funcionario_nome: db.funcionarios.find((f) => f.id === p.funcionario_id)?.nome ?? '',
      obra_nome: db.obras.find((o) => o.id === p.obra_id)?.nome ?? '',
    })).sort((a, b) => (a.periodo_fim < b.periodo_fim ? 1 : -1))
    return {
      filtro,
      empresa: db.empresa.nome,
      rotulo: rotuloPeriodo(filtro.inicio, filtro.fim),
      totais: {
        medicoes: ativas.length,
        custo: soma(ativas.map((m) => m.valor_calculado)),
        receita: soma(ativas.map((m) => m.valor_cobranca_calculado)),
        pago: soma(pagamentos.filter((p) => p.status === 'realizado').map((p) => p.valor_total)),
        pendente: soma(pagamentos.filter((p) => p.status === 'pendente').map((p) => p.valor_total)),
        corrigidas: meds.filter((m) => m.status === 'corrigida').length,
        canceladas: meds.filter((m) => m.status === 'cancelada').length,
        pendentes_aprovacao: meds.filter((m) => m.status === 'pendente_aprovacao').length,
      },
      por_obra: porObra,
      por_funcionario: porFuncionario,
      por_servico: porServico,
      por_categoria: porCategoria,
      serie,
      serie_passo: passo === 7 ? 'semana' : 'dia',
      pagamentos,
    }
  },

  // ── Assinatura (somente visual — nenhuma cobrança real) ────────────────────
  async getAssinatura() {
    await leitura()
    exigir('GESTOR')
    const db = carregarDB()
    return { ...db.assinatura, obras_ativas: db.obras.filter((o) => o.status === 'ativa').length }
  },

  async definirEstadoAssinatura(status: StatusAssinatura) {
    await espera(200)
    exigir('GESTOR')
    const db = carregarDB()
    const hoje = hojeISO()
    db.assinatura.status = status
    if (status === 'trial') {
      db.assinatura.trial_inicio = addDays(hoje, -5)
      db.assinatura.trial_fim = addDays(hoje, 9)
    }
    if (status === 'past_due') {
      db.assinatura.faturas = [
        { id: 'fat-aberta', numero: `BM-${hoje.slice(0, 4)}${hoje.slice(5, 7)}-0331`, emitida_em: addDays(hoje, -6), vencimento: addDays(hoje, -1), obras_ativas: 4, valor: 396, status: 'falhou' },
        ...db.assinatura.faturas.filter((f) => f.id !== 'fat-aberta'),
      ]
    } else {
      db.assinatura.faturas = db.assinatura.faturas.filter((f) => f.id !== 'fat-aberta')
    }
    salvarDB()
    return db.assinatura
  },

  async trocarPlano(plano: 'starter' | 'pro') {
    await escrita()
    exigir('GESTOR')
    const db = carregarDB()
    db.assinatura.plano = plano
    salvarDB()
    return db.assinatura
  },

  // ── Notificações e atividade ───────────────────────────────────────────────
  async listNotificacoes() {
    await leitura()
    const s = sessao()
    const db = carregarDB()
    return db.notificacoes.filter((n) => n.perfis.includes(s.perfil))
  },

  async marcarNotificacoesLidas() {
    await espera(150)
    const s = sessao()
    const db = carregarDB()
    db.notificacoes.forEach((n) => {
      if (n.perfis.includes(s.perfil)) n.lida = true
    })
    salvarDB()
    return true
  },

  async contarPendencias() {
    await espera(80)
    const s = sessao()
    const db = carregarDB()
    return { aprovacoes: s.perfil === 'GESTOR' ? db.medicoes.filter((m) => m.status === 'pendente_aprovacao').length : 0 }
  },

  // ── Engenheiro ─────────────────────────────────────────────────────────────
  async getPainelEngenheiro() {
    await leitura()
    const s = exigir('ENGENHEIRO')
    const db = carregarDB()
    const obras = obrasDoEscopo(db, s).map((o) => resumoObra(db, o))
    const ids = new Set(obras.map((o) => o.id))
    const hoje = hojeISO()
    const minhas = db.medicoes.filter((m) => ids.has(m.obra_id))
    return {
      obras,
      hoje: minhas.filter((m) => m.data === hoje).map((m) => viewMedicao(db, m)),
      semana: serieSemanal(minhas, 6),
      aguardando: minhas.filter((m) => m.status === 'pendente_aprovacao').sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map((m) => viewMedicao(db, m)),
      decididas: db.historico
        .filter((h) => (h.acao === 'aprovada' || h.acao === 'rejeitada') && minhas.some((m) => m.id === h.medicao_id && m.medido_por === s.id))
        .sort((a, b) => (a.data_alteracao < b.data_alteracao ? 1 : -1))
        .slice(0, 6)
        .map((h) => ({ ...h, medicao: viewMedicao(db, db.medicoes.find((m) => m.id === h.medicao_id)!) })),
      equipe: db.funcionarios.filter((f) => f.ativo && f.obra_ids.some((id) => ids.has(id))).length,
      solicitacoes: db.solicitacoes.filter((x) => ids.has(x.obra_id)).length,
    }
  },

  // ── Materiais (prévia Fase 2: somente leitura) ────────────────────────────
  async getMateriais() {
    await leitura()
    const s = exigir('GESTOR', 'COMPRAS', 'ENGENHEIRO')
    const db = carregarDB()
    const escopo = idsObrasEscopo(db, s)
    const obraNome = (id: string) => db.obras.find((o) => o.id === id)?.nome ?? ''
    const matNome = (id: string) => db.materiais.find((m) => m.id === id)
    return {
      materiais: db.materiais.filter((m) => escopo.has(m.obra_id)).map((m) => ({ ...m, obra_nome: obraNome(m.obra_id) })),
      movimentacoes: db.movimentacoes.filter((m) => escopo.has(m.obra_id)).map((m) => ({ ...m, obra_nome: obraNome(m.obra_id), material: matNome(m.material_id)?.nome ?? '', unidade: matNome(m.material_id)?.unidade ?? '' })),
      solicitacoes: db.solicitacoes.filter((m) => escopo.has(m.obra_id)).map((m) => ({ ...m, obra_nome: obraNome(m.obra_id), material: matNome(m.material_id)?.nome ?? '', unidade: matNome(m.material_id)?.unidade ?? '' })),
    }
  },

  // ── Onboarding ─────────────────────────────────────────────────────────────
  async concluirOnboarding() {
    await escrita()
    exigir('GESTOR')
    const db = carregarDB()
    db.onboarding_concluido = true
    salvarDB()
    return true
  },
} satisfies RepositorioApp

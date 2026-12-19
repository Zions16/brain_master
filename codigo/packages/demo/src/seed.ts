// Gerador determinístico da base de demonstração.
// Todos os nomes, empresas e valores são FICTÍCIOS. Nenhum dado real de usuário é usado.
// Os totais (pagamentos, fechamentos, dashboards) são DERIVADOS das medições geradas,
// então os números são coerentes entre si em todas as telas.
import { addDays, diffDays, hojeISO, parseISODate } from './dates'
import { calcularValor, periodoQueContem, totalPeriodo, type Periodo } from './rules'
import type {
  AtividadeRecente,
  DemoDB,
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
  PrecoHistorico,
  Servico,
  SolicitacaoMaterial,
  UnidadeMedida,
  UsuarioSistema,
} from './types'

export const DEMO_DB_VERSION = 3

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const EMPRESA_ID = 'emp-vale-norte'

const USUARIOS: UsuarioSistema[] = [
  { id: 'u-gestor', empresa_id: EMPRESA_ID, nome: 'Marina Albuquerque', email: 'marina@valenorte.demo', perfil: 'GESTOR', ultimo_acesso: '' },
  { id: 'u-eng-rafael', empresa_id: EMPRESA_ID, nome: 'Rafael Teixeira', email: 'rafael@valenorte.demo', perfil: 'ENGENHEIRO', token_acesso: 'ENG-48213', ultimo_acesso: '' },
  { id: 'u-eng-camila', empresa_id: EMPRESA_ID, nome: 'Camila Duarte', email: 'camila@valenorte.demo', perfil: 'ENGENHEIRO', token_acesso: 'ENG-77140', ultimo_acesso: '' },
  { id: 'u-fin', empresa_id: EMPRESA_ID, nome: 'Patrícia Moura', email: 'patricia@valenorte.demo', perfil: 'FINANCEIRO', ultimo_acesso: '' },
  { id: 'u-compras', empresa_id: EMPRESA_ID, nome: 'Diego Barros', email: 'diego@valenorte.demo', perfil: 'COMPRAS', ultimo_acesso: '' },
]

interface ObraSeed {
  id: string
  nome: string
  codigo: string
  endereco: string
  cidade: string
  cliente: string
  tipo: string
  eng: string
  contrato: number
  inicio: number
  fim: number
  status: Obra['status']
  avanco: number
  periodicidade: Periodicidade
  /** dia relativo (negativo) em que a produção parou — obras pausadas/encerradas */
  parouEm?: number
}

const OBRAS: ObraSeed[] = [
  { id: 'obra-acacias', nome: 'Residencial Jardim das Acácias', codigo: 'OBR-014', endereco: 'Rua das Acácias, 410, Casa Amarela', cidade: 'Recife, PE', cliente: 'Incorporadora Maré Alta', tipo: 'Residencial multifamiliar', eng: 'u-eng-rafael', contrato: 2_480_000, inicio: -150, fim: 210, status: 'ativa', avanco: 41, periodicidade: 'quinzenal' },
  { id: 'obra-mirante', nome: 'Edifício Mirante do Capibaribe', codigo: 'OBR-015', endereco: 'Av. Beira Rio, 1.220, Torre', cidade: 'Recife, PE', cliente: 'Ribeira Empreendimentos', tipo: 'Residencial vertical', eng: 'u-eng-rafael', contrato: 3_920_000, inicio: -92, fim: 420, status: 'ativa', avanco: 18, periodicidade: 'quinzenal' },
  { id: 'obra-galpao', nome: 'Galpão Logístico BR-232', codigo: 'OBR-012', endereco: 'Rod. BR-232, km 14', cidade: 'Jaboatão dos Guararapes, PE', cliente: 'TransNordeste Armazéns', tipo: 'Industrial', eng: 'u-eng-camila', contrato: 1_350_000, inicio: -204, fim: 38, status: 'ativa', avanco: 82, periodicidade: 'semanal' },
  { id: 'obra-escola', nome: 'Reforma Escola Santa Luzia', codigo: 'OBR-016', endereco: 'Rua do Sol, 88, Carmo', cidade: 'Olinda, PE', cliente: 'Associação Educacional Santa Luzia', tipo: 'Reforma institucional', eng: 'u-eng-camila', contrato: 640_000, inicio: -47, fim: 74, status: 'ativa', avanco: 27, periodicidade: 'semanal' },
  { id: 'obra-serena', nome: 'Condomínio Vila Serena, Bloco B', codigo: 'OBR-011', endereco: 'Av. Prefeito Geraldo Pinho, 300', cidade: 'Paulista, PE', cliente: 'Vila Serena SPE', tipo: 'Residencial horizontal', eng: 'u-eng-camila', contrato: 1_870_000, inicio: -320, fim: 60, status: 'pausada', avanco: 63, periodicidade: 'quinzenal', parouEm: -34 },
  { id: 'obra-clinica', nome: 'Clínica Boa Viagem', codigo: 'OBR-009', endereco: 'Rua Barão de Souza Leão, 512', cidade: 'Recife, PE', cliente: 'Clínica Boa Viagem Ltda.', tipo: 'Comercial / saúde', eng: 'u-eng-rafael', contrato: 920_000, inicio: -400, fim: -31, status: 'encerrada', avanco: 100, periodicidade: 'mensal', parouEm: -31 },
]

interface ServicoTpl {
  key: string
  nome: string
  categoria: string
  unidade: UnidadeMedida
  pag: number
  cob: number
  min: number
  max: number
  funcoes: string[]
}

const SERVICOS: ServicoTpl[] = [
  { key: 'alvenaria', nome: 'Alvenaria de vedação (bloco cerâmico)', categoria: 'Alvenaria', unidade: 'M2', pag: 28, cob: 52, min: 16, max: 34, funcoes: ['Pedreiro'] },
  { key: 'chapisco', nome: 'Chapisco em parede', categoria: 'Revestimento', unidade: 'M2', pag: 6, cob: 11, min: 40, max: 85, funcoes: ['Servente', 'Pedreiro'] },
  { key: 'reboco', nome: 'Reboco interno', categoria: 'Revestimento', unidade: 'M2', pag: 18, cob: 34, min: 22, max: 46, funcoes: ['Pedreiro'] },
  { key: 'contrapiso', nome: 'Contrapiso regularizado', categoria: 'Pisos', unidade: 'M2', pag: 16, cob: 30, min: 28, max: 62, funcoes: ['Pedreiro', 'Servente'] },
  { key: 'porcelanato', nome: 'Assentamento de porcelanato', categoria: 'Pisos', unidade: 'M2', pag: 34, cob: 62, min: 10, max: 24, funcoes: ['Azulejista'] },
  { key: 'pintura', nome: 'Pintura látex, 2 demãos', categoria: 'Pintura', unidade: 'M2', pag: 12, cob: 24, min: 48, max: 110, funcoes: ['Pintora', 'Pintor'] },
  { key: 'armacao', nome: 'Armação de aço CA-50', categoria: 'Estrutura', unidade: 'KG', pag: 1.9, cob: 3.6, min: 240, max: 620, funcoes: ['Armador'] },
  { key: 'forma', nome: 'Forma de madeira para pilares e vigas', categoria: 'Estrutura', unidade: 'M2', pag: 35, cob: 64, min: 12, max: 30, funcoes: ['Carpinteiro'] },
  { key: 'concreto', nome: 'Lançamento de concreto em laje', categoria: 'Estrutura', unidade: 'M3', pag: 85, cob: 150, min: 3, max: 11, funcoes: ['Pedreiro', 'Servente'] },
  { key: 'eletrica', nome: 'Instalação de ponto elétrico', categoria: 'Instalações', unidade: 'UN', pag: 45, cob: 85, min: 5, max: 16, funcoes: ['Eletricista'] },
  { key: 'hidraulica', nome: 'Instalação de ponto hidráulico', categoria: 'Instalações', unidade: 'UN', pag: 55, cob: 98, min: 3, max: 10, funcoes: ['Encanador'] },
  { key: 'gesso', nome: 'Gesso liso em parede', categoria: 'Acabamento', unidade: 'M2', pag: 14, cob: 27, min: 30, max: 56, funcoes: ['Gesseiro'] },
  { key: 'metalica', nome: 'Montagem de estrutura metálica', categoria: 'Estrutura', unidade: 'KG', pag: 2.4, cob: 4.5, min: 380, max: 900, funcoes: ['Armador'] },
  { key: 'piso-ind', nome: 'Piso industrial nivelado', categoria: 'Pisos', unidade: 'M2', pag: 22, cob: 41, min: 60, max: 140, funcoes: ['Pedreiro', 'Servente'] },
]

const SERVICOS_POR_OBRA: Record<string, string[]> = {
  'obra-acacias': ['alvenaria', 'chapisco', 'reboco', 'contrapiso', 'porcelanato', 'eletrica', 'pintura'],
  'obra-mirante': ['armacao', 'forma', 'concreto', 'alvenaria', 'porcelanato', 'hidraulica'],
  'obra-galpao': ['armacao', 'concreto', 'metalica', 'piso-ind', 'eletrica', 'alvenaria'],
  'obra-escola': ['pintura', 'gesso', 'reboco', 'hidraulica', 'contrapiso'],
  'obra-serena': ['alvenaria', 'reboco', 'contrapiso', 'pintura', 'chapisco'],
  'obra-clinica': ['pintura', 'gesso', 'porcelanato'],
}

const FUNCIONARIOS: Array<Pick<Funcionario, 'id' | 'nome' | 'funcao' | 'obra_ids' | 'tipo_pagamento' | 'ativo'> & { tel: string; cpf: string; adm: number }> = [
  { id: 'func-josue', nome: 'Josué Ferreira da Silva', funcao: 'Pedreiro', obra_ids: ['obra-acacias'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 8812-4407', cpf: '412-08', adm: -410 },
  { id: 'func-edvaldo', nome: 'Edvaldo Santos', funcao: 'Pedreiro', obra_ids: ['obra-acacias'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 9731-0582', cpf: '771-35', adm: -300 },
  { id: 'func-luciano', nome: 'Luciano Batista', funcao: 'Servente', obra_ids: ['obra-acacias'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 8640-2219', cpf: '903-61', adm: -148 },
  { id: 'func-rosangela', nome: 'Rosângela Lima', funcao: 'Azulejista', obra_ids: ['obra-acacias', 'obra-mirante'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 9205-7713', cpf: '258-90', adm: -380 },
  { id: 'func-cicero', nome: 'Cícero Araújo', funcao: 'Armador', obra_ids: ['obra-mirante'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 8577-3046', cpf: '634-17', adm: -95 },
  { id: 'func-wellington', nome: 'Wellington Souza', funcao: 'Carpinteiro', obra_ids: ['obra-mirante'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 9418-6650', cpf: '185-42', adm: -90 },
  { id: 'func-ivanildo', nome: 'Ivanildo Barbosa', funcao: 'Pedreiro', obra_ids: ['obra-mirante'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 8166-9921', cpf: '547-03', adm: -88 },
  { id: 'func-genilson', nome: 'Genilson Pereira', funcao: 'Eletricista', obra_ids: ['obra-acacias', 'obra-galpao'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 9970-1384', cpf: '320-76', adm: -260 },
  { id: 'func-marcos', nome: 'Marcos Vinícius Rocha', funcao: 'Armador', obra_ids: ['obra-galpao'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 8324-5598', cpf: '819-24', adm: -200 },
  { id: 'func-damiao', nome: 'Damião Oliveira', funcao: 'Pedreiro', obra_ids: ['obra-galpao'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 9653-2087', cpf: '106-58', adm: -198 },
  { id: 'func-severino', nome: 'Severino Cavalcanti', funcao: 'Servente', obra_ids: ['obra-galpao'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 8491-7730', cpf: '467-12', adm: -190 },
  { id: 'func-adriana', nome: 'Adriana Nascimento', funcao: 'Pintora', obra_ids: ['obra-escola', 'obra-clinica'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 9122-4865', cpf: '752-39', adm: -420 },
  { id: 'func-fabio', nome: 'Fábio Monteiro', funcao: 'Encanador', obra_ids: ['obra-escola', 'obra-mirante'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 8708-1152', cpf: '293-85', adm: -60 },
  { id: 'func-arimateia', nome: 'José Arimatéia Costa', funcao: 'Gesseiro', obra_ids: ['obra-escola', 'obra-clinica'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 9387-6024', cpf: '584-60', adm: -390 },
  { id: 'func-valdir', nome: 'Valdir Gomes', funcao: 'Pedreiro', obra_ids: ['obra-escola'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 8259-3371', cpf: '938-47', adm: -46 },
  { id: 'func-reginaldo', nome: 'Reginaldo Melo', funcao: 'Pedreiro', obra_ids: ['obra-serena'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 9046-8810', cpf: '127-93', adm: -330 },
  { id: 'func-erivaldo', nome: 'Erivaldo Ramos', funcao: 'Servente', obra_ids: ['obra-serena'], tipo_pagamento: 'POR_PRODUCAO', ativo: true, tel: '(81) 9 8873-1459', cpf: '660-28', adm: -318 },
  { id: 'func-tiago', nome: 'Tiago Henrique Alves', funcao: 'Servente', obra_ids: ['obra-acacias'], tipo_pagamento: 'POR_PRODUCAO', ativo: false, tel: '(81) 9 9518-0263', cpf: '381-54', adm: -140 },
]

/** Reajustes de preço (proposto: histórico de preço). Medições anteriores mantêm o preço antigo. */
const REAJUSTES: Array<{ obra: string; key: string; diaRel: number; anterior: number; motivo: string }> = [
  { obra: 'obra-acacias', key: 'alvenaria', diaRel: -38, anterior: 26, motivo: 'Reajuste acordado com a equipe após troca do bloco para 14×19×39.' },
  { obra: 'obra-escola', key: 'pintura', diaRel: -19, anterior: 11, motivo: 'Inclusão de selador acrílico na especificação da pintura.' },
  { obra: 'obra-galpao', key: 'armacao', diaRel: -60, anterior: 1.75, motivo: 'Correção de preço após renegociação com a equipe de armação.' },
]

const FORMAS = ['PIX', 'Transferência bancária', 'PIX']

export function gerarBaseDemo(hoje: string = hojeISO()): DemoDB {
  const rnd = mulberry32(20261128)
  const rint = (a: number, b: number) => Math.floor(a + rnd() * (b - a + 1))
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)]
  const dia = (rel: number) => addDays(hoje, rel)
  // registros de hoje nunca ficam no futuro: horário limitado a alguns minutos antes de agora
  const agora = new Date()
  const minAgora = agora.getHours() * 60 + agora.getMinutes()
  const ts = (iso: string, h = 17, m = 30) => {
    if (iso === hoje && h * 60 + m > minAgora) {
      const t = Math.max(0, minAgora - 5 - ((h * 7 + m) % 50))
      h = Math.floor(t / 60)
      m = t % 60
    }
    return `${iso}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`
  }

  const usuarios = USUARIOS.map((u, i) => ({ ...u, ultimo_acesso: ts(dia(-(i % 3)), 8 + i, 12 + i * 7) }))

  const obras: Obra[] = OBRAS.map((o) => ({
    id: o.id,
    empresa_id: EMPRESA_ID,
    nome: o.nome,
    codigo: o.codigo,
    endereco: o.endereco,
    cidade: o.cidade,
    cliente: o.cliente,
    tipo: o.tipo,
    responsavel_id: o.eng,
    engenheiros_ids: [o.eng],
    data_inicio: dia(o.inicio),
    data_prev_fim: dia(o.fim),
    status: o.status,
    valor_contrato: o.contrato,
    periodicidade: o.periodicidade,
    avanco_fisico: o.avanco,
    created_at: ts(dia(o.inicio - 6), 10),
  }))

  // ── Serviços + histórico de preço ──────────────────────────────────────────
  const servicos: Servico[] = []
  const precos: PrecoHistorico[] = []
  for (const o of OBRAS) {
    for (const key of SERVICOS_POR_OBRA[o.id]) {
      const tpl = SERVICOS.find((s) => s.key === key)!
      const id = `srv-${o.id.replace('obra-', '')}-${key}`
      const media = (tpl.min + tpl.max) / 2
      servicos.push({
        id,
        obra_id: o.id,
        nome: tpl.nome,
        categoria: tpl.categoria,
        unidade_medida: tpl.unidade,
        tipo_cobranca: 'empreitada',
        valor_pagamento: tpl.pag,
        valor_cobranca: tpl.cob,
        quantidade_prevista: Math.round(media * (tpl.unidade === 'KG' ? 140 : 160)),
        ativo: true,
        created_at: ts(dia(o.inicio - 5), 11),
      })
      const reaj = REAJUSTES.find((r) => r.obra === o.id && r.key === key)
      if (reaj) {
        precos.push({ id: `preco-${id}-0`, servico_id: id, valor_pagamento: reaj.anterior, valor_cobranca: tpl.cob, vigente_desde: dia(o.inicio - 5), alterado_por: 'u-gestor', motivo: 'Preço inicial do contrato.' })
        precos.push({ id: `preco-${id}-1`, servico_id: id, valor_pagamento: tpl.pag, valor_cobranca: tpl.cob, vigente_desde: dia(reaj.diaRel), alterado_por: 'u-gestor', motivo: reaj.motivo })
      } else {
        precos.push({ id: `preco-${id}-0`, servico_id: id, valor_pagamento: tpl.pag, valor_cobranca: tpl.cob, vigente_desde: dia(o.inicio - 5), alterado_por: 'u-gestor', motivo: 'Preço inicial do contrato.' })
      }
    }
  }

  const precoVigente = (servicoId: string, data: string) => {
    const lista = precos.filter((p) => p.servico_id === servicoId && p.vigente_desde <= data)
    return lista.sort((a, b) => (a.vigente_desde < b.vigente_desde ? 1 : -1))[0]
  }

  const funcionarios: Funcionario[] = FUNCIONARIOS.map((f, i) => ({
    id: f.id,
    empresa_id: EMPRESA_ID,
    obra_ids: f.obra_ids,
    nome: f.nome,
    funcao: f.funcao,
    cpf_final: `***.***.${f.cpf}`,
    telefone: f.tel,
    tipo_pagamento: f.tipo_pagamento,
    token_acesso: `FUN-${String(31407 + i * 1373).slice(0, 5)}`,
    ativo: f.ativo,
    admissao: dia(f.adm),
    created_at: ts(dia(f.adm), 9),
  }))

  // ── Medições ───────────────────────────────────────────────────────────────
  const medicoes: Medicao[] = []
  const historico: MedicaoHistorico[] = []
  const JANELA = 112

  for (const o of OBRAS) {
    const fimProducao = Math.min(0, o.parouEm ?? 0, o.fim)
    const inicioProducao = Math.max(-JANELA, o.inicio)
    const equipe = FUNCIONARIOS.filter((f) => f.obra_ids.includes(o.id))
    const servObra = servicos.filter((s) => s.obra_id === o.id)
    for (let d = inicioProducao; d <= fimProducao; d++) {
      const data = dia(d)
      const dow = parseISODate(data).getDay()
      if (dow === 0) continue
      for (const f of equipe) {
        if (!f.ativo && d > -30) continue
        if (d < f.adm) continue
        const chance = dow === 6 ? 0.08 : f.obra_ids.length > 1 ? 0.17 : 0.3
        if (rnd() > chance) continue
        const possiveis = servObra.filter((s) => {
          const tpl = SERVICOS.find((t) => t.nome === s.nome)!
          return tpl.funcoes.includes(f.funcao)
        })
        if (possiveis.length === 0) continue
        const s = pick(possiveis)
        const tpl = SERVICOS.find((t) => t.nome === s.nome)!
        const qtdBruta = tpl.min + rnd() * (tpl.max - tpl.min)
        const quantidade = tpl.unidade === 'UN' || tpl.unidade === 'KG' ? Math.round(qtdBruta) : Math.round(qtdBruta * 10) / 10
        const preco = precoVigente(s.id, data)
        medicoes.push({
          id: '',
          numero: 0,
          obra_id: o.id,
          funcionario_id: f.id,
          servico_id: s.id,
          quantidade,
          valor_unitario: preco.valor_pagamento,
          valor_calculado: calcularValor(quantidade, preco.valor_pagamento),
          valor_cobranca_calculado: calcularValor(quantidade, preco.valor_cobranca),
          data,
          medido_por: o.eng,
          status: 'ativa',
          created_at: ts(data, 16 + (dow % 3), rint(0, 59)),
        })
      }
    }
  }

  medicoes.sort((a, b) => (a.created_at < b.created_at ? -1 : 1))
  medicoes.forEach((m, i) => {
    m.numero = 1001 + i
    m.id = `med-${m.numero}`
  })

  // Aprovação: medições recentes do engenheiro ficam pendentes; o restante foi aprovado pelo gestor.
  for (const m of medicoes) {
    const idade = diffDays(hoje, m.data)
    if (idade <= 4 && rnd() < 0.55) {
      m.status = 'pendente_aprovacao'
    } else {
      m.aprovado_por = 'u-gestor'
    }
    if (idade <= 1 && rnd() < 0.25) {
      // parte da medição do dia foi registrada direto pelo gestor (entra ativa, RN-005)
      m.medido_por = 'u-gestor'
      m.status = 'ativa'
      m.aprovado_por = undefined
    }
  }

  let hseq = 1
  const hist = (h: Omit<MedicaoHistorico, 'id'>) => historico.push({ id: `hist-${hseq++}`, ...h })

  for (const m of medicoes) {
    hist({ medicao_id: m.id, alterado_por: m.medido_por, data_alteracao: m.created_at, acao: 'criada', campo_alterado: 'status', valor_anterior: '', valor_novo: m.medido_por === 'u-gestor' ? 'ativa' : 'pendente_aprovacao', motivo: m.medido_por === 'u-gestor' ? 'Registrada pelo gestor (entra ativa).' : 'Registrada em campo pelo engenheiro.' })
    if (m.aprovado_por) {
      const quando = addDays(m.data, 1)
      hist({ medicao_id: m.id, alterado_por: 'u-gestor', data_alteracao: ts(quando > hoje ? hoje : quando, 9, 10), acao: 'aprovada', campo_alterado: 'status', valor_anterior: 'pendente_aprovacao', valor_novo: 'ativa', motivo: 'Conferida com o diário de obra.' })
    }
  }

  // Cancelamentos (nunca DELETE — RN-002)
  const cancelar: Array<{ idx: number; motivo: string; rejeicao?: boolean }> = [
    { idx: medicoes.length - 260, motivo: 'Lançamento duplicado do mesmo serviço no mesmo dia.' },
    { idx: medicoes.length - 95, motivo: 'Trecho refeito por falha de prumo. Produção não considerada.' },
    { idx: medicoes.length - 21, motivo: 'Quantidade não confere com a vistoria de campo.', rejeicao: true },
  ]
  for (const c of cancelar) {
    const m = medicoes[c.idx]
    if (!m) continue
    const anterior = m.status
    m.status = 'cancelada'
    hist({ medicao_id: m.id, alterado_por: 'u-gestor', data_alteracao: ts(addDays(m.data, 1) > hoje ? hoje : addDays(m.data, 1), 10, 5), acao: c.rejeicao ? 'rejeitada' : 'cancelada', campo_alterado: 'status', valor_anterior: anterior, valor_novo: 'cancelada', motivo: c.rejeicao ? `Medição rejeitada: ${c.motivo}` : c.motivo })
  }

  // Correções (RN-003): original vira `corrigida`, nova medição `ativa` substitui.
  const corrigir: Array<{ idx: number; fator: number; motivo: string }> = [
    { idx: medicoes.length - 70, fator: 0.85, motivo: 'Área medida incluía o vão da janela. Quantidade refeita no local.' },
    { idx: medicoes.length - 44, fator: 1.12, motivo: 'Faltou somar o trecho do corredor do 2º pavimento.' },
    { idx: medicoes.length - 18, fator: 0.9, motivo: 'Medição revisada após conferência com o projeto de paginação.' },
    { idx: medicoes.length - 9, fator: 0.8, motivo: 'Peso da armação recalculado pela tabela de bitolas.' },
  ]
  let proximoNumero = 1001 + medicoes.length
  for (const c of corrigir) {
    const orig = medicoes[c.idx]
    if (!orig || orig.status !== 'ativa') continue
    const servico = servicos.find((s) => s.id === orig.servico_id)!
    const quantidade = servico.unidade_medida === 'UN' || servico.unidade_medida === 'KG'
      ? Math.round(orig.quantidade * c.fator)
      : Math.round(orig.quantidade * c.fator * 10) / 10
    const quando = addDays(orig.data, 2) > hoje ? hoje : addDays(orig.data, 2)
    const nova: Medicao = {
      ...orig,
      id: `med-${proximoNumero}`,
      numero: proximoNumero,
      quantidade,
      // mantém o preço unitário da medição original (sem retroatividade — RN-001)
      valor_calculado: calcularValor(quantidade, orig.valor_unitario),
      valor_cobranca_calculado: calcularValor(quantidade, orig.valor_cobranca_calculado / orig.quantidade),
      substitui_id: orig.id,
      aprovado_por: 'u-gestor',
      medido_por: 'u-gestor',
      created_at: ts(quando, 11, 20),
    }
    proximoNumero++
    orig.status = 'corrigida'
    orig.substituida_por_id = nova.id
    medicoes.push(nova)
    hist({ medicao_id: orig.id, alterado_por: 'u-gestor', data_alteracao: nova.created_at, acao: 'corrigida', campo_alterado: 'quantidade', valor_anterior: String(orig.quantidade), valor_novo: String(quantidade), motivo: c.motivo })
    hist({ medicao_id: nova.id, alterado_por: 'u-gestor', data_alteracao: nova.created_at, acao: 'substituta', campo_alterado: 'substitui_id', valor_anterior: orig.id, valor_novo: nova.id, motivo: c.motivo })
  }

  // ── Pagamentos e fechamentos (derivados das medições ativas) ───────────────
  const pagamentos: Pagamento[] = []
  const fechamentos: Fechamento[] = []
  const chavesFechamento = new Map<string, Fechamento>()
  let pseq = 1
  let fseq = 41

  for (const o of OBRAS) {
    const obra = obras.find((x) => x.id === o.id)!
    const atual = periodoQueContem(hoje, o.periodicidade)
    const inicioJanela = dia(Math.max(-JANELA, o.inicio))
    let p: Periodo = periodoQueContem(addDays(atual.inicio, -1), o.periodicidade)
    const periodos: Periodo[] = []
    while (p.fim >= inicioJanela) {
      periodos.push(p)
      p = periodoQueContem(addDays(p.inicio, -1), o.periodicidade)
    }
    periodos.forEach((per, idxPer) => {
      const maisRecente = idxPer === 0
      // período mais recente fica pendente nas obras ativas quinzenais e na escola (semanal)
      const pendente = maisRecente && o.status === 'ativa' && (o.periodicidade === 'quinzenal' || o.id === 'obra-escola')
      const chave = `${o.periodicidade}|${per.inicio}`
      let fech = chavesFechamento.get(chave)
      if (!fech) {
        fech = {
          id: `fech-${fseq}`,
          codigo: `FCH-${String(fseq).padStart(4, '0')}`,
          periodicidade: o.periodicidade,
          periodo_inicio: per.inicio,
          periodo_fim: per.fim,
          obra_ids: [],
          total_medicoes: 0,
          total_funcionarios: 0,
          valor_total: 0,
          fechado_por: 'u-gestor',
          fechado_em: ts(addDays(per.fim, 1) > hoje ? hoje : addDays(per.fim, 1), 18, 40),
          pagamento_ids: [],
        }
        fseq++
        chavesFechamento.set(chave, fech)
      }
      const equipe = funcionarios.filter((f) => f.obra_ids.includes(o.id))
      let teve = false
      for (const f of equipe) {
        const { total, quantidade } = totalPeriodo(medicoes, f.id, per.inicio, per.fim, o.id)
        if (total <= 0) continue
        teve = true
        const id = `pag-${pseq++}`
        const pago = !pendente
        const dataPag = addDays(per.fim, o.periodicidade === 'semanal' ? 1 : 3)
        pagamentos.push({
          id,
          obra_id: o.id,
          funcionario_id: f.id,
          fechamento_id: fech.id,
          periodo_inicio: per.inicio,
          periodo_fim: per.fim,
          valor_total: total,
          total_medicoes: quantidade,
          status: pago ? 'realizado' : 'pendente',
          data_pagamento: pago ? (dataPag > hoje ? hoje : dataPag) : undefined,
          pago_por: pago ? 'u-fin' : undefined,
          forma_pagamento: pago ? FORMAS[pseq % FORMAS.length] : undefined,
          created_at: fech.fechado_em,
        })
        fech.pagamento_ids.push(id)
        fech.total_medicoes += quantidade
        fech.valor_total = Math.round((fech.valor_total + total) * 100) / 100
      }
      if (teve && !fech.obra_ids.includes(obra.id)) fech.obra_ids.push(obra.id)
    })
  }
  for (const f of Array.from(chavesFechamento.values())) {
    if (f.obra_ids.length === 0) continue
    f.total_funcionarios = new Set(pagamentos.filter((p) => p.fechamento_id === f.id).map((p) => p.funcionario_id)).size
    fechamentos.push(f)
  }
  fechamentos.sort((a, b) => (a.periodo_fim < b.periodo_fim ? 1 : -1))

  // ── Atividade recente ─────────────────────────────────────────────────────
  const nomeF = (id: string) => funcionarios.find((f) => f.id === id)?.nome.split(' ')[0] ?? ''
  const nomeU = (id: string) => usuarios.find((u) => u.id === id)?.nome ?? ''
  const nomeO = (id: string) => obras.find((o) => o.id === id)?.nome ?? ''
  const atividades: AtividadeRecente[] = []
  const recentes = [...medicoes].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 9)
  for (const m of recentes) {
    const s = servicos.find((x) => x.id === m.servico_id)!
    atividades.push({
      id: `atv-m-${m.id}`,
      tipo: m.substitui_id ? 'correcao' : 'medicao',
      descricao: m.substitui_id
        ? `Correção da medição #${medicoes.find((x) => x.id === m.substitui_id)?.numero} (${nomeF(m.funcionario_id)}, ${s.nome.toLowerCase()})`
        : `${nomeF(m.funcionario_id)}: ${m.quantidade.toLocaleString('pt-BR')} ${s.unidade_medida.toLowerCase()} de ${s.nome.toLowerCase()} em ${nomeO(m.obra_id)}`,
      autor: nomeU(m.medido_por),
      data: m.created_at,
      href: `/medicoes/${m.id}`,
    })
  }
  const ultimosPag = pagamentos.filter((p) => p.status === 'realizado').sort((a, b) => ((a.data_pagamento ?? '') < (b.data_pagamento ?? '') ? 1 : -1)).slice(0, 3)
  for (const p of ultimosPag) {
    atividades.push({ id: `atv-p-${p.id}`, tipo: 'pagamento', descricao: `Pagamento de ${nomeF(p.funcionario_id)} marcado como realizado (${nomeO(p.obra_id)})`, autor: nomeU('u-fin'), data: ts(p.data_pagamento!, 10, 15), href: `/financeiro/pagamentos` })
  }
  if (fechamentos[0]) {
    atividades.push({ id: 'atv-f-1', tipo: 'fechamento', descricao: `Fechamento ${fechamentos[0].codigo} gerado`, autor: nomeU('u-gestor'), data: fechamentos[0].fechado_em, href: `/fechamento/${fechamentos[0].id}` })
  }
  atividades.sort((a, b) => (a.data < b.data ? 1 : -1))

  // ── Materiais (prévia Fase 2) ─────────────────────────────────────────────
  const materiaisBase: Array<[string, string, string, number, number, string]> = [
    ['Cimento CP-II 50 kg', 'Aglomerantes', 'saco', 38, 60, 'obra-acacias'],
    ['Bloco cerâmico 14×19×39', 'Alvenaria', 'un', 4200, 3000, 'obra-acacias'],
    ['Areia média lavada', 'Agregados', 'm³', 12, 8, 'obra-acacias'],
    ['Argamassa AC-III 20 kg', 'Argamassas', 'saco', 0, 40, 'obra-acacias'],
    ['Vergalhão CA-50 10 mm', 'Aço', 'barra', 410, 300, 'obra-mirante'],
    ['Vergalhão CA-50 12,5 mm', 'Aço', 'barra', 180, 250, 'obra-mirante'],
    ['Chapa compensada resinada 18 mm', 'Formas', 'chapa', 64, 40, 'obra-mirante'],
    ['Concreto usinado fck 30', 'Concreto', 'm³', 0, 0, 'obra-mirante'],
    ['Perfil W 200×26,6', 'Estrutura metálica', 'barra', 22, 10, 'obra-galpao'],
    ['Eletroduto corrugado 25 mm', 'Elétrica', 'rolo', 6, 10, 'obra-galpao'],
    ['Tinta acrílica fosca 18 L', 'Pintura', 'lata', 14, 10, 'obra-escola'],
    ['Massa corrida 25 kg', 'Pintura', 'balde', 5, 8, 'obra-escola'],
    ['Gesso em pó 40 kg', 'Acabamento', 'saco', 31, 20, 'obra-escola'],
    ['Tubo PVC soldável 25 mm', 'Hidráulica', 'barra', 48, 30, 'obra-escola'],
  ]
  const materiais: Material[] = materiaisBase.map(([nome, categoria, unidade, atual, minimo, obra], i) => ({
    id: `mat-${i + 1}`, nome, categoria, unidade, estoque_atual: atual, estoque_minimo: minimo, obra_id: obra,
  }))
  const movimentacoes: MovimentacaoMaterial[] = []
  for (let i = 0; i < 26; i++) {
    const mat = materiais[i % materiais.length]
    const entrada = i % 3 !== 0
    movimentacoes.push({
      id: `mov-${i + 1}`,
      material_id: mat.id,
      obra_id: mat.obra_id,
      tipo: entrada ? 'entrada' : 'saida',
      quantidade: entrada ? rint(10, 80) : rint(4, 30),
      data: ts(dia(-i * 2 - rint(0, 1)), 8 + (i % 8), 10),
      responsavel: entrada ? 'Diego Barros' : nomeU(OBRAS.find((o) => o.id === mat.obra_id)!.eng),
      documento: entrada ? `NF ${48120 + i * 17}` : undefined,
    })
  }
  const solicitacoes: SolicitacaoMaterial[] = [
    { id: 'sol-1', codigo: 'SOL-0087', material_id: 'mat-4', obra_id: 'obra-acacias', quantidade: 60, solicitante: 'Rafael Teixeira', data: ts(dia(-1), 9, 40), urgencia: 'alta', status: 'aberta' },
    { id: 'sol-2', codigo: 'SOL-0086', material_id: 'mat-6', obra_id: 'obra-mirante', quantidade: 120, solicitante: 'Rafael Teixeira', data: ts(dia(-2), 14, 5), urgencia: 'alta', status: 'em_cotacao' },
    { id: 'sol-3', codigo: 'SOL-0085', material_id: 'mat-10', obra_id: 'obra-galpao', quantidade: 8, solicitante: 'Camila Duarte', data: ts(dia(-3), 10, 30), urgencia: 'normal', status: 'em_cotacao' },
    { id: 'sol-4', codigo: 'SOL-0084', material_id: 'mat-12', obra_id: 'obra-escola', quantidade: 10, solicitante: 'Camila Duarte', data: ts(dia(-4), 16, 0), urgencia: 'normal', status: 'aberta' },
    { id: 'sol-5', codigo: 'SOL-0083', material_id: 'mat-1', obra_id: 'obra-acacias', quantidade: 80, solicitante: 'Rafael Teixeira', data: ts(dia(-8), 8, 15), urgencia: 'normal', status: 'atendida' },
    { id: 'sol-6', codigo: 'SOL-0082', material_id: 'mat-11', obra_id: 'obra-escola', quantidade: 12, solicitante: 'Camila Duarte', data: ts(dia(-11), 11, 45), urgencia: 'normal', status: 'atendida' },
  ]

  // ── Assinatura (estado inicial: ativa no plano Pro) ───────────────────────
  const obrasAtivas = obras.filter((o) => o.status === 'ativa').length
  const faturas = Array.from({ length: 5 }, (_, i) => {
    const emitida = dia(-30 * (i + 1) + 2)
    const ativasNoMes = Math.max(2, obrasAtivas - (i > 2 ? 1 : 0))
    return {
      id: `fat-${i + 1}`,
      numero: `BM-${2026}${String(11 - i).padStart(2, '0')}-0${318 + i}`,
      emitida_em: emitida,
      vencimento: addDays(emitida, 5),
      obras_ativas: ativasNoMes,
      valor: ativasNoMes * 99,
      status: 'paga' as const,
    }
  })

  const notificacoes: Notificacao[] = [
    { id: 'n-1', titulo: 'Medições aguardando aprovação', descricao: `${medicoes.filter((m) => m.status === 'pendente_aprovacao').length} medições registradas em campo precisam de revisão.`, data: ts(hoje, 8, 0), lida: false, href: '/aprovacoes', severidade: 'atencao', perfis: ['GESTOR'] },
    { id: 'n-2', titulo: 'Pagamentos pendentes do último fechamento', descricao: 'Há pagamentos gerados e ainda não marcados como realizados.', data: ts(dia(-1), 18, 50), lida: false, href: '/financeiro/pagamentos', severidade: 'atencao', perfis: ['GESTOR', 'FINANCEIRO'] },
    { id: 'n-3', titulo: 'Galpão BR-232 perto do prazo', descricao: 'Faltam 38 dias para o término previsto e o avanço físico está em 82%.', data: ts(dia(-2), 9, 0), lida: false, href: '/obras/obra-galpao', severidade: 'info', perfis: ['GESTOR', 'ENGENHEIRO'] },
    { id: 'n-4', titulo: 'Material zerado: Argamassa AC-III', descricao: 'Estoque da obra Jardim das Acácias chegou a zero.', data: ts(dia(-1), 7, 30), lida: false, href: '/materiais', severidade: 'critico', perfis: ['COMPRAS', 'GESTOR'] },
    { id: 'n-5', titulo: 'Novo pagamento disponível', descricao: 'Seu pagamento da última quinzena foi registrado.', data: ts(dia(-3), 10, 0), lida: true, href: '/minha-producao/pagamentos', severidade: 'info', perfis: ['FUNCIONARIO'] },
  ]

  return {
    versao: DEMO_DB_VERSION,
    gerado_em: hoje,
    empresa: { id: EMPRESA_ID, nome: 'Construtora Vale Norte', cnpj: '12.345.678/0001-95', cidade: 'Recife, PE' },
    usuarios,
    obras,
    funcionarios,
    servicos,
    precos,
    medicoes,
    historico,
    pagamentos,
    fechamentos,
    assinatura: {
      status: 'active',
      plano: 'pro',
      trial_inicio: dia(-170),
      trial_fim: dia(-156),
      proxima_cobranca: dia(8),
      obras_ativas: obrasAtivas,
      forma_pagamento: 'Cartão final 4242',
      faturas,
    },
    atividades,
    notificacoes,
    materiais,
    movimentacoes,
    solicitacoes,
    onboarding_concluido: true,
  }
}

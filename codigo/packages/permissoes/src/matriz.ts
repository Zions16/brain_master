// Matriz de permissões do Brain Master: perfil × ação → escopo.
//
// FONTE ÚNICA para:
//   - a API (autoridade final): `exigir(acao)` em cada rota + checagem de escopo
//     no servidor (empresa, obras vinculadas, próprio registro);
//   - web e mobile: organizar menus e telas (nunca como segurança).
//
// Escopos:
//   empresa           todos os registros da empresa do usuário (RN-030)
//   obras_vinculadas  só obras em obra_usuario do usuário (RN-031); para
//                     funcionários, só os alocados nessas obras
//   proprio           só os registros do próprio funcionário (RN-032)
//
// Decisões aprovadas (Sprint 1, 2026-12-07):
//   - ENGENHEIRO vê somente funcionários das obras às quais está vinculado.
//   - FUNCIONARIO vê somente os próprios registros.
//   - COMPRAS não vê medições, serviços (preços) nem pagamentos (RN-033).
//   - Valores de contrato/margem da obra: só GESTOR e FINANCEIRO.

export const PERFIS = ['GESTOR', 'ENGENHEIRO', 'FUNCIONARIO', 'COMPRAS', 'FINANCEIRO'] as const
export type Perfil = (typeof PERFIS)[number]

export type Escopo = 'empresa' | 'obras_vinculadas' | 'proprio'

type Regra = Readonly<Partial<Record<Perfil, Escopo>>>

const so = (...perfis: Perfil[]): Regra => Object.fromEntries(perfis.map((p) => [p, 'empresa'])) as Regra

export const MATRIZ = {
  // ── Empresa, painel e usuários ────────────────────────────────────────────
  'empresa.ver': { GESTOR: 'empresa', FINANCEIRO: 'empresa', ENGENHEIRO: 'empresa', COMPRAS: 'empresa', FUNCIONARIO: 'empresa' },
  'empresa.gerenciar': so('GESTOR'),
  'painel.gestor': so('GESTOR'),
  'painel.engenheiro': { ENGENHEIRO: 'obras_vinculadas' },
  'usuarios.gerenciar': so('GESTOR'),
  'engenheiros.gerenciar': so('GESTOR'),

  // ── Obras ─────────────────────────────────────────────────────────────────
  'obras.listar': so('GESTOR', 'FINANCEIRO'),
  'obras.listar_vinculadas': { ENGENHEIRO: 'obras_vinculadas', COMPRAS: 'obras_vinculadas' },
  'obras.ver': {
    GESTOR: 'empresa',
    FINANCEIRO: 'empresa',
    ENGENHEIRO: 'obras_vinculadas',
    COMPRAS: 'obras_vinculadas',
    FUNCIONARIO: 'proprio',
  },
  'obras.ver_financeiro': so('GESTOR', 'FINANCEIRO'),
  'obras.gerenciar': so('GESTOR'),
  'obras.equipe_resumo': { GESTOR: 'empresa', ENGENHEIRO: 'obras_vinculadas' },

  // ── Funcionários ──────────────────────────────────────────────────────────
  'funcionarios.listar': { GESTOR: 'empresa', ENGENHEIRO: 'obras_vinculadas' },
  'funcionarios.ver': { GESTOR: 'empresa', ENGENHEIRO: 'obras_vinculadas' },
  'funcionarios.producao': { GESTOR: 'empresa', ENGENHEIRO: 'obras_vinculadas', FUNCIONARIO: 'proprio' },
  'funcionarios.meu_perfil': { FUNCIONARIO: 'proprio', ENGENHEIRO: 'proprio', GESTOR: 'proprio' },
  'funcionarios.gerenciar': so('GESTOR'),
  'funcionarios.regenerar_codigo': so('GESTOR'),

  // ── Serviços (preços de mão de obra) ──────────────────────────────────────
  'servicos.ver': {
    GESTOR: 'empresa',
    FINANCEIRO: 'empresa',
    ENGENHEIRO: 'obras_vinculadas',
    FUNCIONARIO: 'proprio',
  },
  'servicos.gerenciar': so('GESTOR'),

  // ── Medições e aprovações ─────────────────────────────────────────────────
  'medicoes.ver': {
    GESTOR: 'empresa',
    FINANCEIRO: 'empresa',
    ENGENHEIRO: 'obras_vinculadas',
    FUNCIONARIO: 'proprio',
  },
  'medicoes.registrar': { GESTOR: 'empresa', ENGENHEIRO: 'obras_vinculadas' },
  'medicoes.corrigir': { GESTOR: 'empresa', ENGENHEIRO: 'obras_vinculadas' },
  'medicoes.cancelar': so('GESTOR'),
  'medicoes.historico': { GESTOR: 'empresa', ENGENHEIRO: 'obras_vinculadas' },
  'aprovacoes.listar': so('GESTOR'),
  'aprovacoes.decidir': so('GESTOR'),

  // ── Financeiro, pagamentos e relatórios ───────────────────────────────────
  'financeiro.ver': so('GESTOR', 'FINANCEIRO'),
  'pagamentos.ver': so('GESTOR', 'FINANCEIRO'),
  'pagamentos.gerenciar': so('GESTOR', 'FINANCEIRO'),
  'fechamentos.gerenciar': so('GESTOR', 'FINANCEIRO'),
  'relatorios.ver': so('GESTOR', 'FINANCEIRO'),

  // ── Núcleo contratual e Central de Importação (2026-12-10) ─────────────────
  // Valores de venda ao cliente: só GESTOR e FINANCEIRO. ENGENHEIRO fica de fora
  // até a decisão D3 (o banco aplica a mesma regra no acesso direto).
  'clientes.ver': so('GESTOR', 'FINANCEIRO'),
  'clientes.gerenciar': so('GESTOR'),
  'contratos.ver': so('GESTOR', 'FINANCEIRO'),
  'contratos.gerenciar': so('GESTOR'),
  'boletins.ver': so('GESTOR', 'FINANCEIRO'),
  'boletins.gerenciar': so('GESTOR'),
  'boletins.aprovar': so('GESTOR'),
  'fiscal.ver': so('GESTOR', 'FINANCEIRO'),
  'fiscal.gerenciar': so('GESTOR', 'FINANCEIRO'),
  'importacao.enviar': so('GESTOR'),
  'importacao.ver': so('GESTOR'),
  'importacao.decidir': so('GESTOR'),

  // ── Assinatura ────────────────────────────────────────────────────────────
  'assinatura.ver': so('GESTOR', 'FINANCEIRO'),
  'assinatura.gerenciar': so('GESTOR'),

  // ── Materiais (Fase 2) ────────────────────────────────────────────────────
  'materiais.ver': { GESTOR: 'empresa', COMPRAS: 'obras_vinculadas', ENGENHEIRO: 'obras_vinculadas' },
} as const satisfies Record<string, Regra>

export type Acao = keyof typeof MATRIZ

export const ACOES = Object.keys(MATRIZ) as Acao[]

/** Escopo do perfil para a ação, ou `null` quando não há permissão. */
export function escopoDe(perfil: Perfil | string | undefined | null, acao: Acao): Escopo | null {
  if (!perfil) return null
  const regra: Regra = MATRIZ[acao]
  return regra[perfil as Perfil] ?? null
}

/** O perfil pode executar a ação (em algum escopo)? */
export function pode(perfil: Perfil | string | undefined | null, acao: Acao): boolean {
  return escopoDe(perfil, acao) !== null
}

/** Perfis com qualquer permissão para a ação. */
export function perfisCom(acao: Acao): Perfil[] {
  return PERFIS.filter((p) => escopoDe(p, acao) !== null)
}

export function ehPerfil(valor: unknown): valor is Perfil {
  return typeof valor === 'string' && (PERFIS as readonly string[]).includes(valor)
}

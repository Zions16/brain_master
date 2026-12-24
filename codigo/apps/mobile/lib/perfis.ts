// Navegação por perfil (RN-030 a RN-033).
// ATENÇÃO: isto controla apenas a INTERFACE. No produto, a API decide o acesso;
// no modo demonstração o repositório também recusa (erro 403) o que o perfil não vê.
import type { ComponentProps } from 'react'
import type { Feather } from '@expo/vector-icons'
import type { Perfil } from '@brain-master/demo'

export type Icone = ComponentProps<typeof Feather>['name']

export type Aba = 'inicio' | 'obras' | 'medicoes' | 'aprovacoes' | 'financeiro' | 'pagamentos' | 'materiais' | 'mais'

export const ABAS: Record<Aba, { titulo: string; icone: Icone }> = {
  inicio: { titulo: 'Início', icone: 'home' },
  obras: { titulo: 'Obras', icone: 'briefcase' },
  medicoes: { titulo: 'Medições', icone: 'clipboard' },
  aprovacoes: { titulo: 'Aprovações', icone: 'check-square' },
  financeiro: { titulo: 'Financeiro', icone: 'dollar-sign' },
  pagamentos: { titulo: 'Pagamentos', icone: 'credit-card' },
  materiais: { titulo: 'Materiais', icone: 'package' },
  mais: { titulo: 'Mais', icone: 'menu' },
}

/** Abas visíveis na barra inferior de cada perfil (as demais continuam acessíveis pelo menu "Mais"). */
export const ABAS_POR_PERFIL: Record<Perfil, Aba[]> = {
  GESTOR: ['inicio', 'obras', 'medicoes', 'aprovacoes', 'mais'],
  ENGENHEIRO: ['inicio', 'obras', 'medicoes', 'mais'],
  FUNCIONARIO: ['inicio', 'medicoes', 'pagamentos', 'mais'],
  FINANCEIRO: ['inicio', 'pagamentos', 'medicoes', 'mais'],
  COMPRAS: ['inicio', 'obras', 'mais'],
}

export interface ItemMenu {
  rota: string
  titulo: string
  descricao?: string
  icone: Icone
  fase2?: boolean
}

export interface GrupoMenu {
  titulo: string
  itens: ItemMenu[]
}

const I = {
  financeiro: { rota: '/financeiro', titulo: 'Painel financeiro', descricao: 'A pagar, produção e próximos pagamentos', icone: 'dollar-sign' },
  pagamentos: { rota: '/pagamentos', titulo: 'Pagamentos', descricao: 'Pendentes, realizados e cancelados', icone: 'credit-card' },
  fechamento: { rota: '/fechamento', titulo: 'Fechar período', descricao: 'Gera os pagamentos da semana, quinzena ou mês', icone: 'lock' },
  fechamentos: { rota: '/fechamentos', titulo: 'Histórico de fechamentos', icone: 'archive' },
  folha: { rota: '/folha', titulo: 'Folha por produção', descricao: 'Quanto cada funcionário produziu', icone: 'file-text' },
  relatorios: { rota: '/relatorios', titulo: 'Relatórios', descricao: 'Produção, obras, funcionários e margem', icone: 'bar-chart-2' },
  funcionarios: { rota: '/funcionarios', titulo: 'Funcionários', icone: 'users' },
  servicos: { rota: '/servicos', titulo: 'Serviços e preços', icone: 'tool' },
  obras: { rota: '/obras', titulo: 'Obras', icone: 'briefcase' },
  medicoes: { rota: '/medicoes', titulo: 'Medições', icone: 'clipboard' },
  materiais: { rota: '/materiais', titulo: 'Materiais', descricao: 'Prévia da Fase 2', icone: 'package', fase2: true },
  usuarios: { rota: '/usuarios', titulo: 'Usuários e acessos', descricao: 'Engenheiros, financeiro e compras', icone: 'key' },
  assinatura: { rota: '/assinatura', titulo: 'Assinatura', descricao: 'Plano, período de teste e faturas', icone: 'award' },
  notificacoes: { rota: '/notificacoes', titulo: 'Notificações', icone: 'bell' },
  perfil: { rota: '/perfil', titulo: 'Meu perfil', icone: 'user' },
  configuracoes: { rota: '/configuracoes', titulo: 'Configurações', icone: 'settings' },
} satisfies Record<string, ItemMenu>

export const MENU_POR_PERFIL: Record<Perfil, GrupoMenu[]> = {
  GESTOR: [
    { titulo: 'Equipe e preços', itens: [I.funcionarios, I.servicos, I.usuarios] },
    { titulo: 'Financeiro', itens: [I.financeiro, I.fechamento, I.pagamentos, I.folha, I.fechamentos, I.relatorios] },
    { titulo: 'Fase 2', itens: [I.materiais] },
    { titulo: 'Conta', itens: [I.assinatura, I.notificacoes, I.perfil, I.configuracoes] },
  ],
  ENGENHEIRO: [
    { titulo: 'Campo', itens: [I.funcionarios, I.servicos] },
    { titulo: 'Fase 2', itens: [I.materiais] },
    { titulo: 'Conta', itens: [I.notificacoes, I.perfil, I.configuracoes] },
  ],
  FUNCIONARIO: [{ titulo: 'Conta', itens: [I.perfil, I.configuracoes] }],
  FINANCEIRO: [
    { titulo: 'Financeiro', itens: [I.fechamento, I.folha, I.fechamentos, I.relatorios] },
    { titulo: 'Consulta', itens: [I.obras, I.funcionarios, I.servicos] },
    { titulo: 'Conta', itens: [I.notificacoes, I.perfil, I.configuracoes] },
  ],
  COMPRAS: [{ titulo: 'Conta', itens: [I.notificacoes, I.perfil, I.configuracoes] }],
}

/** Perfis que podem abrir cada área (espelha o web e o repositório). */
export const ACESSO = {
  obras: ['GESTOR', 'ENGENHEIRO', 'FINANCEIRO', 'COMPRAS'],
  obraNova: ['GESTOR'],
  funcionarios: ['GESTOR', 'ENGENHEIRO', 'FINANCEIRO'],
  funcionarioNovo: ['GESTOR'],
  servicos: ['GESTOR', 'ENGENHEIRO', 'FINANCEIRO'],
  medicoes: ['GESTOR', 'ENGENHEIRO', 'FINANCEIRO', 'FUNCIONARIO'],
  medicaoNova: ['GESTOR', 'ENGENHEIRO'],
  aprovacoes: ['GESTOR'],
  financeiro: ['GESTOR', 'FINANCEIRO'],
  pagamentos: ['GESTOR', 'FINANCEIRO', 'FUNCIONARIO'],
  materiais: ['GESTOR', 'ENGENHEIRO', 'COMPRAS'],
  usuarios: ['GESTOR'],
  assinatura: ['GESTOR'],
} satisfies Record<string, Perfil[]>

export type Area = keyof typeof ACESSO

export function pode(perfil: Perfil | undefined, area: Area): boolean {
  return !!perfil && (ACESSO[area] as Perfil[]).includes(perfil)
}

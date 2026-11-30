// Navegação e visibilidade por perfil (regras RN-030 a RN-033).
// ATENÇÃO: no modo demonstração isto controla apenas a INTERFACE.
// A proteção real é responsabilidade da API (service/controller) e da RLS.
import {
  BarChart3,
  Boxes,
  Building2,
  ClipboardCheck,
  CreditCard,
  FileSpreadsheet,
  HardHat,
  Home,
  LayoutDashboard,
  ListChecks,
  Lock,
  Ruler,
  Settings,
  UserRound,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { Perfil } from '@/data/types'

export const PERFIL_LABEL: Record<Perfil, string> = {
  GESTOR: 'Gestor',
  ENGENHEIRO: 'Engenheiro',
  FUNCIONARIO: 'Funcionário',
  FINANCEIRO: 'Financeiro',
  COMPRAS: 'Compras',
}

export const PERFIL_DESCRICAO: Record<Perfil, string> = {
  GESTOR: 'Visão completa: obras, equipe, medições, aprovações, financeiro e assinatura.',
  ENGENHEIRO: 'Registra medições nas obras vinculadas e acompanha a equipe em campo.',
  FUNCIONARIO: 'Vê somente a própria produção, medições e pagamentos.',
  FINANCEIRO: 'Folha, fechamento de período, pagamentos e relatórios financeiros.',
  COMPRAS: 'Materiais, estoque e solicitações. Sem acesso a valores de mão de obra.',
}

export const PERFIS: Perfil[] = ['GESTOR', 'ENGENHEIRO', 'FUNCIONARIO', 'FINANCEIRO', 'COMPRAS']

/** Usuário de demonstração assumido por cada perfil. */
export const USUARIO_DEMO: Record<Perfil, { id: string; nome: string }> = {
  GESTOR: { id: 'u-gestor', nome: 'Marina Albuquerque' },
  ENGENHEIRO: { id: 'u-eng-rafael', nome: 'Rafael Teixeira' },
  FUNCIONARIO: { id: 'func-josue', nome: 'Josué Ferreira da Silva' },
  FINANCEIRO: { id: 'u-fin', nome: 'Patrícia Moura' },
  COMPRAS: { id: 'u-compras', nome: 'Diego Barros' },
}

export const HOME_POR_PERFIL: Record<Perfil, string> = {
  GESTOR: '/dashboard',
  ENGENHEIRO: '/engenheiro',
  FUNCIONARIO: '/minha-producao',
  FINANCEIRO: '/financeiro',
  COMPRAS: '/materiais',
}

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
  /** contador opcional exibido no item (ex.: aprovações pendentes) */
  badge?: 'aprovacoes'
  /** item de fase futura */
  fase2?: boolean
}

export interface NavGroup {
  titulo?: string
  itens: NavItem[]
}

export const NAV: Record<Perfil, NavGroup[]> = {
  GESTOR: [
    { itens: [{ href: '/dashboard', label: 'Painel', icon: LayoutDashboard }] },
    {
      titulo: 'Operação',
      itens: [
        { href: '/obras', label: 'Obras', icon: Building2 },
        { href: '/funcionarios', label: 'Funcionários', icon: Users },
        { href: '/servicos', label: 'Serviços', icon: Wrench },
        { href: '/medicoes', label: 'Medições', icon: Ruler },
        { href: '/aprovacoes', label: 'Aprovações', icon: ClipboardCheck, badge: 'aprovacoes' },
      ],
    },
    {
      titulo: 'Financeiro',
      itens: [
        { href: '/financeiro', label: 'Financeiro', icon: Wallet },
        { href: '/fechamento', label: 'Fechamento', icon: ListChecks },
        { href: '/relatorios', label: 'Relatórios', icon: BarChart3 },
      ],
    },
    {
      titulo: 'Empresa',
      itens: [
        { href: '/engenheiros', label: 'Usuários e acessos', icon: HardHat },
        { href: '/materiais', label: 'Materiais', icon: Boxes, fase2: true },
        { href: '/billing', label: 'Assinatura', icon: CreditCard },
        { href: '/configuracoes', label: 'Configurações', icon: Settings },
      ],
    },
  ],
  ENGENHEIRO: [
    { itens: [{ href: '/engenheiro', label: 'Início', icon: Home }] },
    {
      titulo: 'Campo',
      itens: [
        { href: '/obras', label: 'Minhas obras', icon: Building2 },
        { href: '/medicoes', label: 'Medições', icon: Ruler },
        { href: '/funcionarios', label: 'Equipe', icon: Users },
        { href: '/servicos', label: 'Serviços', icon: Wrench },
        { href: '/materiais', label: 'Materiais', icon: Boxes, fase2: true },
      ],
    },
  ],
  FUNCIONARIO: [
    {
      itens: [
        { href: '/minha-producao', label: 'Minha produção', icon: BarChart3 },
        { href: '/minha-producao/medicoes', label: 'Minhas medições', icon: Ruler },
        { href: '/minha-producao/pagamentos', label: 'Meus pagamentos', icon: Wallet },
      ],
    },
  ],
  FINANCEIRO: [
    { itens: [{ href: '/financeiro', label: 'Financeiro', icon: Wallet }] },
    {
      titulo: 'Pagamentos',
      itens: [
        { href: '/financeiro/folha', label: 'Folha de pagamento', icon: FileSpreadsheet },
        { href: '/financeiro/pagamentos', label: 'Pagamentos', icon: CreditCard },
        { href: '/fechamento', label: 'Fechamento', icon: ListChecks },
        { href: '/relatorios', label: 'Relatórios', icon: BarChart3 },
      ],
    },
    {
      titulo: 'Consulta',
      itens: [
        { href: '/obras', label: 'Obras', icon: Building2 },
        { href: '/funcionarios', label: 'Funcionários', icon: Users },
        { href: '/medicoes', label: 'Medições', icon: Ruler },
      ],
    },
  ],
  COMPRAS: [
    {
      itens: [
        { href: '/materiais', label: 'Materiais', icon: Boxes, fase2: true },
        { href: '/obras', label: 'Obras', icon: Building2 },
      ],
    },
  ],
}

/** Itens do rodapé da sidebar (todos os perfis). */
export const NAV_CONTA: NavItem[] = [{ href: '/perfil', label: 'Meu perfil', icon: UserRound }]

/** Prefixos de rota liberados por perfil. GESTOR acessa tudo. */
const ACESSO: Record<Perfil, string[]> = {
  GESTOR: ['*'],
  ENGENHEIRO: ['/engenheiro', '/obras', '/medicoes', '/funcionarios', '/servicos', '/materiais', '/perfil'],
  FUNCIONARIO: ['/minha-producao', '/perfil'],
  FINANCEIRO: ['/financeiro', '/fechamento', '/relatorios', '/obras', '/funcionarios', '/medicoes', '/servicos', '/perfil'],
  COMPRAS: ['/materiais', '/obras', '/perfil'],
}

/** Rotas de criação/edição que perfis de consulta não acessam. */
const SO_LEITURA: Partial<Record<Perfil, RegExp[]>> = {
  FINANCEIRO: [/^\/obras\/nova/, /^\/obras\/[^/]+\/editar/, /^\/funcionarios\/novo/, /^\/medicoes\/nova/],
  COMPRAS: [/^\/obras\/nova/, /^\/obras\/[^/]+\/(editar|medicoes|pagamentos|funcionarios|servicos)/],
  ENGENHEIRO: [/^\/obras\/nova/, /^\/obras\/[^/]+\/(editar|pagamentos)/, /^\/funcionarios\/novo/],
}

export function podeAcessar(perfil: Perfil, pathname: string): boolean {
  const regras = ACESSO[perfil]
  if (regras.includes('*')) return true
  if (SO_LEITURA[perfil]?.some((r) => r.test(pathname))) return false
  return regras.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

export const ICONE_BLOQUEIO = Lock

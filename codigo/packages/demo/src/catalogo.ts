// Catálogos de interface compartilhados por web e mobile.
import type { TipoPagamento } from './types'

// Planos e preços: mesmos valores publicados na landing comercial (website-brainmaster/Pricing.tsx).
export const PLANOS = [
  {
    id: 'starter' as const,
    nome: 'Starter',
    preco: 79,
    periodo: 'por obra ativa/mês',
    descricao: 'Para empreiteiros com 1 ou 2 obras.',
    recursos: ['1 obra ativa', 'Funcionários ilimitados', 'Medições ilimitadas', '3 perfis de usuário', 'Relatórios básicos', 'Suporte por e-mail'],
  },
  {
    id: 'pro' as const,
    nome: 'Pro',
    preco: 99,
    periodo: 'por obra ativa/mês',
    descricao: 'Para construtoras em crescimento.',
    destaque: true,
    recursos: ['Obras ilimitadas', 'Funcionários ilimitados', 'Medições ilimitadas', '5 perfis de usuário', 'Relatórios avançados e exportação', 'Gestão de materiais (Fase 2)', 'Suporte prioritário'],
  },
  {
    id: 'enterprise' as const,
    nome: 'Enterprise',
    preco: null,
    periodo: 'contrato anual',
    descricao: 'Múltiplas empresas e equipes grandes.',
    recursos: ['Tudo do plano Pro', 'Multiempresa', 'API de integração', 'Onboarding dedicado', 'SLA garantido'],
  },
]

export const FUNCOES = ['Pedreiro', 'Servente', 'Armador', 'Carpinteiro', 'Eletricista', 'Encanador', 'Pintor', 'Pintora', 'Gesseiro', 'Azulejista', 'Mestre de obras']
export const TIPO_PAGAMENTO_LABEL: Record<TipoPagamento, string> = { POR_PRODUCAO: 'Por produção', DIARIA: 'Diária', HORA: 'Por hora', MISTO: 'Misto' }

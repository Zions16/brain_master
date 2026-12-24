// Perfis da demonstração (rótulos e usuário assumido). Navegação fica em cada app.
import type { Perfil } from './types'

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

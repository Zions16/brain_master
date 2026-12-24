// IDs e credenciais do seed de teste (supabase/seeds/seed_teste.sql).
// Somente dados fictícios, válidos apenas no Supabase local.

export const SEGREDO_CODIGO_TESTE = 'teste-local-codigo-acesso-NAO-USAR-EM-PRODUCAO-9f3c'
export const SENHA_TESTE = 'Senha-Teste-Local-123'

const a = (n: string) => `a0000000-0000-4000-8000-0000000000${n}`
const b = (n: string) => `b0000000-0000-4000-8000-0000000000${n}`

export const ALFA = {
  empresa: a('01'),
  gestor: { id: a('11'), email: 'gestor.alfa@teste.local' },
  eng1: { id: a('12'), email: 'eng1.alfa@teste.local', codigo: 'ENG-TSTA2222' }, // só Obra Norte
  eng2: { id: a('13'), email: 'eng2.alfa@teste.local', codigo: 'ENG-TSTA3333' }, // só Obra Sul
  financeiro: { id: a('14'), email: 'financeiro.alfa@teste.local' },
  compras: { id: a('15'), email: 'compras.alfa@teste.local' },
  obraNorte: a('21'),
  obraSul: a('22'),
  func1: { id: a('31'), codigo: 'FUN-TSTA2222' }, // Obra Norte
  func2: { id: a('32'), codigo: 'FUN-TSTA3333' }, // Obra Norte
  func3: { id: a('33'), codigo: 'FUN-TSTA4444' }, // Obra Sul
  servicoNorte: a('41'),
  servicoSul: a('42'),
  medicaoFunc1: a('51'),
  medicaoFunc2: a('52'),
  medicaoPendenteNorte: a('53'),
  medicaoPendenteSul: a('54'),
  pagamentoRealizado: a('61'),
  pagamentoPendente: a('62'),
}

export const BETA = {
  empresa: b('01'),
  gestor: { id: b('11'), email: 'gestor.beta@teste.local' },
  eng: { id: b('12'), email: 'eng.beta@teste.local', codigo: 'ENG-TSTB2222' },
  obra: b('21'),
  func1: { id: b('31'), codigo: 'FUN-TSTB2222' },
  servico: b('41'),
  medicaoAtiva: b('51'),
  medicaoPendente: b('52'),
  pagamentoRealizado: b('61'),
}

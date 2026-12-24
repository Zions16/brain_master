import { describe, expect, it } from 'vitest'
import { ACOES, MATRIZ, PERFIS, escopoDe, pode, perfisCom, type Acao } from '../src'

describe('matriz de permissões', () => {
  it('toda ação tem pelo menos um perfil e só usa perfis e escopos válidos', () => {
    for (const acao of ACOES) {
      const regra = MATRIZ[acao] as Record<string, string>
      expect(Object.keys(regra).length, acao).toBeGreaterThan(0)
      for (const [perfil, escopo] of Object.entries(regra)) {
        expect(PERFIS).toContain(perfil)
        expect(['empresa', 'obras_vinculadas', 'proprio']).toContain(escopo)
      }
    }
  })

  it('ENGENHEIRO só vê funcionários das obras vinculadas (decisão aprovada)', () => {
    expect(escopoDe('ENGENHEIRO', 'funcionarios.listar')).toBe('obras_vinculadas')
    expect(escopoDe('ENGENHEIRO', 'funcionarios.ver')).toBe('obras_vinculadas')
    expect(escopoDe('ENGENHEIRO', 'funcionarios.producao')).toBe('obras_vinculadas')
  })

  it('ENGENHEIRO opera apenas em obras vinculadas (RN-031)', () => {
    const acoes: Acao[] = ['obras.ver', 'servicos.ver', 'medicoes.ver', 'medicoes.registrar', 'medicoes.corrigir', 'medicoes.historico']
    for (const a of acoes) expect(escopoDe('ENGENHEIRO', a), a).toBe('obras_vinculadas')
  })

  it('FUNCIONARIO só acessa os próprios registros (RN-032)', () => {
    for (const acao of ACOES) {
      const e = escopoDe('FUNCIONARIO', acao)
      // a única exceção é ler os dados públicos da própria empresa (nome, CNPJ)
      if (acao === 'empresa.ver') continue
      expect(e === null || e === 'proprio', acao).toBe(true)
    }
  })

  it('FUNCIONARIO não vê financeiro, pagamentos de outros, aprovações nem relatórios', () => {
    const negadas: Acao[] = [
      'financeiro.ver', 'pagamentos.ver', 'pagamentos.gerenciar', 'aprovacoes.listar', 'aprovacoes.decidir',
      'relatorios.ver', 'funcionarios.listar', 'funcionarios.ver', 'obras.listar', 'obras.ver_financeiro',
      'medicoes.registrar', 'medicoes.corrigir',
    ]
    for (const a of negadas) expect(pode('FUNCIONARIO', a), a).toBe(false)
  })

  it('COMPRAS não vê valores de mão de obra (RN-033)', () => {
    const negadas: Acao[] = ['medicoes.ver', 'servicos.ver', 'pagamentos.ver', 'financeiro.ver', 'relatorios.ver', 'obras.ver_financeiro', 'funcionarios.listar']
    for (const a of negadas) expect(pode('COMPRAS', a), a).toBe(false)
    expect(pode('COMPRAS', 'materiais.ver')).toBe(true)
  })

  it('aprovar, cancelar medição e gerenciar serviços são só do GESTOR', () => {
    expect(perfisCom('aprovacoes.decidir')).toEqual(['GESTOR'])
    expect(perfisCom('medicoes.cancelar')).toEqual(['GESTOR'])
    expect(perfisCom('servicos.gerenciar')).toEqual(['GESTOR'])
  })

  it('núcleo contratual e importação: valores de venda só para GESTOR e FINANCEIRO', () => {
    const leitura: Acao[] = ['clientes.ver', 'contratos.ver', 'boletins.ver', 'fiscal.ver']
    for (const a of leitura) expect(perfisCom(a), a).toEqual(['GESTOR', 'FINANCEIRO'])
    for (const a of ['clientes.gerenciar', 'contratos.gerenciar', 'boletins.gerenciar', 'boletins.aprovar', 'importacao.enviar', 'importacao.ver', 'importacao.decidir'] as Acao[]) {
      expect(perfisCom(a), a).toEqual(['GESTOR'])
    }
    expect(perfisCom('fiscal.gerenciar')).toEqual(['GESTOR', 'FINANCEIRO'])
  })

  it('perfil desconhecido ou ausente não tem permissão alguma', () => {
    for (const acao of ACOES) {
      expect(pode('ADMIN', acao)).toBe(false)
      expect(pode(undefined, acao)).toBe(false)
      expect(pode(null, acao)).toBe(false)
    }
  })
})

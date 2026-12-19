// Isolamento entre empresas (RN-030 / S1), por obra (RN-031 / S5),
// por funcionário (RN-032 / S4) e de valores de mão de obra (RN-033).
// Cada teste de segurança prova que o acesso indevido é BLOQUEADO;
// os controles positivos provam que o acesso legítimo continua funcionando.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { chamar, fecharApp, lista, loginCodigo, loginEmail } from './apoio'
import { ALFA, BETA } from './dados'

const V1 = '/api/v1'
let gestorA: string
let gestorB: string
let financeiroA: string
let comprasA: string
let eng1: string
let func1: string

beforeAll(async () => {
  gestorA = await loginEmail(ALFA.gestor.email)
  gestorB = await loginEmail(BETA.gestor.email)
  financeiroA = await loginEmail(ALFA.financeiro.email)
  comprasA = await loginEmail(ALFA.compras.email)
  eng1 = (await loginCodigo(ALFA.eng1.codigo)).access_token
  func1 = (await loginCodigo(ALFA.func1.codigo)).access_token
})

afterAll(fecharApp)

describe('S1 — fila de aprovação não vaza entre empresas', () => {
  it('gestor da Alfa recebe só pendências da Alfa (e não as da Beta)', async () => {
    const r = await chamar('GET', `${V1}/medicoes/pendentes`, { token: gestorA })
    expect(r.status).toBe(200)
    const ids = lista<{ id: string }>(r).map((m) => m.id)
    expect(ids).toEqual(expect.arrayContaining([ALFA.medicaoPendenteNorte, ALFA.medicaoPendenteSul]))
    expect(ids).not.toContain(BETA.medicaoPendente)
  })

  it('gestor da Beta recebe só a pendência da Beta', async () => {
    const r = await chamar('GET', `${V1}/medicoes/pendentes`, { token: gestorB })
    expect(r.status).toBe(200)
    expect(lista<{ id: string }>(r).map((m) => m.id)).toEqual([BETA.medicaoPendente])
  })
})

describe('RN-030 — Empresa A não acessa dados da Empresa B', () => {
  const rotasDaBeta = [
    `${V1}/obras/${BETA.obra}`,
    `${V1}/obras/${BETA.obra}/medicoes`,
    `${V1}/obras/${BETA.obra}/medicoes/${BETA.medicaoAtiva}`,
    `${V1}/obras/${BETA.obra}/servicos`,
    `${V1}/obras/${BETA.obra}/pagamentos`,
    `${V1}/obras/${BETA.obra}/funcionarios/resumo`,
    `${V1}/funcionarios/${BETA.func1.id}`,
    `${V1}/funcionarios/${BETA.func1.id}/medicoes`,
    `${V1}/funcionarios/${BETA.func1.id}/pagamentos`,
  ]

  for (const rota of rotasDaBeta) {
    it(`gestor da Alfa recebe 404 em ${rota.replace(V1, '')}`, async () => {
      const r = await chamar('GET', rota, { token: gestorA })
      expect(r.status).toBe(404)
      expect(r.corpo.code).toBe('NAO_ENCONTRADO')
      expect(JSON.stringify(r.corpo)).not.toContain('Beta')
    })
  }

  it('gestor da Alfa não aprova medição da Beta', async () => {
    const r = await chamar('PATCH', `${V1}/obras/${BETA.obra}/medicoes/${BETA.medicaoPendente}/aprovar`, { token: gestorA, corpo: {} })
    expect(r.status).toBe(404)
  })

  it('gestor da Alfa não registra medição em obra da Beta', async () => {
    const r = await chamar('POST', `${V1}/obras/${BETA.obra}/medicoes`, {
      token: gestorA,
      corpo: { funcionario_id: BETA.func1.id, servico_id: BETA.servico, quantidade: 1 },
    })
    expect(r.status).toBe(404)
  })

  it('listagens da Alfa não trazem nada da Beta', async () => {
    const obras = await chamar('GET', `${V1}/obras`, { token: gestorA })
    expect(lista<{ empresa_id: string }>(obras).every((o) => o.empresa_id === ALFA.empresa)).toBe(true)
    const funcs = await chamar('GET', `${V1}/funcionarios`, { token: gestorA })
    expect(lista<{ empresa_id: string }>(funcs).every((f) => f.empresa_id === ALFA.empresa)).toBe(true)
    expect(lista<{ id: string }>(funcs).map((f) => f.id)).not.toContain(BETA.func1.id)
  })

  it('código de acesso nunca aparece nas respostas (nem o hash)', async () => {
    const r = await chamar('GET', `${V1}/funcionarios`, { token: gestorA })
    const texto = JSON.stringify(r.corpo)
    expect(texto).not.toMatch(/codigo_acesso_hash|token_acesso|TSTA/)
  })

  it('controle positivo: gestor da Alfa acessa a própria obra', async () => {
    const r = await chamar('GET', `${V1}/obras/${ALFA.obraNorte}/medicoes`, { token: gestorA })
    expect(r.status).toBe(200)
    expect(lista(r).length).toBeGreaterThan(0)
  })
})

describe('RN-031 / S5 — engenheiro só acessa obras vinculadas', () => {
  it('engenheiro 1 NÃO lê medições da Obra Sul (não vinculada)', async () => {
    const r = await chamar('GET', `${V1}/obras/${ALFA.obraSul}/medicoes`, { token: eng1 })
    expect(r.status).toBe(403)
    expect(r.corpo.code).toBe('OBRA_NAO_VINCULADA')
  })

  it('engenheiro 1 NÃO lê a Obra Sul nem os serviços dela', async () => {
    expect((await chamar('GET', `${V1}/obras/${ALFA.obraSul}`, { token: eng1 })).corpo.code).toBe('OBRA_NAO_VINCULADA')
    expect((await chamar('GET', `${V1}/obras/${ALFA.obraSul}/servicos`, { token: eng1 })).corpo.code).toBe('OBRA_NAO_VINCULADA')
    expect((await chamar('GET', `${V1}/obras/${ALFA.obraSul}/funcionarios/resumo`, { token: eng1 })).corpo.code).toBe('OBRA_NAO_VINCULADA')
  })

  it('engenheiro 1 NÃO registra medição na Obra Sul', async () => {
    const r = await chamar('POST', `${V1}/obras/${ALFA.obraSul}/medicoes`, {
      token: eng1,
      corpo: { funcionario_id: ALFA.func3.id, servico_id: ALFA.servicoSul, quantidade: 5 },
    })
    expect(r.status).toBe(403)
    expect(r.corpo.code).toBe('OBRA_NAO_VINCULADA')
  })

  it('engenheiro 1 NÃO corrige medição da Obra Sul', async () => {
    const r = await chamar('PATCH', `${V1}/obras/${ALFA.obraSul}/medicoes/${ALFA.medicaoPendenteSul}/corrigir`, {
      token: eng1,
      corpo: { quantidade: 1, motivo: 'tentativa fora da obra vinculada' },
    })
    expect(r.status).toBe(403)
  })

  it('engenheiro 1 NÃO registra medição para funcionário de outra obra, mesmo na própria obra', async () => {
    const r = await chamar('POST', `${V1}/obras/${ALFA.obraNorte}/medicoes`, {
      token: eng1,
      corpo: { funcionario_id: ALFA.func3.id, servico_id: ALFA.servicoNorte, quantidade: 2 },
    })
    expect(r.status).toBe(403)
    expect(r.corpo.code).toBe('OBRA_NAO_VINCULADA')
  })

  it('engenheiro 1 vê SOMENTE funcionários das obras vinculadas (decisão aprovada)', async () => {
    const r = await chamar('GET', `${V1}/funcionarios`, { token: eng1 })
    expect(r.status).toBe(200)
    const funcs = lista<{ id: string; obra_id: string }>(r)
    // todos alocados na única obra vinculada ao engenheiro 1 (Obra Norte)
    expect(funcs.length).toBeGreaterThanOrEqual(2)
    expect(funcs.every((f) => f.obra_id === ALFA.obraNorte)).toBe(true)
    const ids = funcs.map((f) => f.id)
    expect(ids).toEqual(expect.arrayContaining([ALFA.func1.id, ALFA.func2.id]))
    expect(ids).not.toContain(ALFA.func3.id)
    expect(ids).not.toContain(BETA.func1.id)
  })

  it('engenheiro 1 NÃO abre o cadastro nem a produção de funcionário da Obra Sul', async () => {
    const cadastro = await chamar('GET', `${V1}/funcionarios/${ALFA.func3.id}`, { token: eng1 })
    expect(cadastro.status).toBe(403)
    const producao = await chamar('GET', `${V1}/funcionarios/${ALFA.func3.id}/medicoes`, { token: eng1 })
    expect(producao.status).toBe(403)
  })

  it('engenheiro não aprova medições (só o gestor)', async () => {
    const r = await chamar('PATCH', `${V1}/obras/${ALFA.obraNorte}/medicoes/${ALFA.medicaoPendenteNorte}/aprovar`, { token: eng1, corpo: {} })
    expect(r.status).toBe(403)
    expect(r.corpo.code).toBe('SEM_PERMISSAO')
  })

  it('engenheiro não vê valor de cobrança nem valor do contrato', async () => {
    const meds = await chamar('GET', `${V1}/obras/${ALFA.obraNorte}/medicoes`, { token: eng1 })
    expect(lista(meds).every((m) => !('valor_cobranca_calculado' in m))).toBe(true)
    const obra = await chamar('GET', `${V1}/obras/${ALFA.obraNorte}`, { token: eng1 })
    expect(obra.corpo.data).not.toHaveProperty('valor_contrato')
  })

  it('controle positivo: engenheiro 1 registra medição na própria obra (fica pendente)', async () => {
    const r = await chamar('POST', `${V1}/obras/${ALFA.obraNorte}/medicoes`, {
      token: eng1,
      corpo: { funcionario_id: ALFA.func2.id, servico_id: ALFA.servicoNorte, quantidade: 3 },
    })
    expect(r.status).toBe(201)
    expect((r.corpo.data as { status: string }).status).toBe('pendente_aprovacao')
  })
})

describe('RN-032 / S4 — funcionário só acessa os próprios registros', () => {
  it('lista de medições da obra traz SOMENTE as do próprio funcionário', async () => {
    const r = await chamar('GET', `${V1}/obras/${ALFA.obraNorte}/medicoes`, { token: func1 })
    expect(r.status).toBe(200)
    const meds = lista<{ funcionario_id: string }>(r)
    expect(meds.length).toBeGreaterThan(0)
    expect(meds.every((m) => m.funcionario_id === ALFA.func1.id)).toBe(true)
  })

  it('NÃO abre medição de outro funcionário', async () => {
    const r = await chamar('GET', `${V1}/obras/${ALFA.obraNorte}/medicoes/${ALFA.medicaoFunc2}`, { token: func1 })
    expect(r.status).toBe(403)
    expect(r.corpo.code).toBe('REGISTRO_DE_OUTRO_FUNCIONARIO')
  })

  it('NÃO consulta produção, medições nem pagamentos de outro funcionário', async () => {
    for (const sufixo of ['medicoes', 'pagamentos', 'producao?inicio=2026-11-01&fim=2026-11-30']) {
      const r = await chamar('GET', `${V1}/funcionarios/${ALFA.func2.id}/${sufixo}`, { token: func1 })
      expect(r.status, sufixo).toBe(403)
      expect(r.corpo.code, sufixo).toBe('REGISTRO_DE_OUTRO_FUNCIONARIO')
    }
  })

  it('NÃO acessa obra em que não está alocado', async () => {
    const r = await chamar('GET', `${V1}/obras/${ALFA.obraSul}/medicoes`, { token: func1 })
    expect(r.status).toBe(403)
  })

  it('NÃO acessa listagens, financeiro, aprovações, pagamentos nem relatórios', async () => {
    const rotas = [
      `${V1}/funcionarios`,
      `${V1}/obras`,
      `${V1}/medicoes/pendentes`,
      `${V1}/obras/${ALFA.obraNorte}/pagamentos`,
      `${V1}/relatorios/fechamento?inicio=2026-11-01&fim=2026-11-30`,
      `${V1}/funcionarios/${ALFA.func2.id}`,
    ]
    for (const rota of rotas) {
      const r = await chamar('GET', rota, { token: func1 })
      expect(r.status, rota).toBe(403)
    }
  })

  it('NÃO vê valores de cobrança (receita da empresa)', async () => {
    const servicos = await chamar('GET', `${V1}/obras/${ALFA.obraNorte}/servicos`, { token: func1 })
    expect(servicos.status).toBe(200)
    expect(lista(servicos).every((s) => !('valor_cobranca' in s))).toBe(true)
  })

  it('controle positivo: consulta a própria produção e os próprios pagamentos', async () => {
    const pag = await chamar('GET', `${V1}/funcionarios/${ALFA.func1.id}/pagamentos`, { token: func1 })
    expect(pag.status).toBe(200)
    expect(lista<{ funcionario_id: string }>(pag).every((p) => p.funcionario_id === ALFA.func1.id)).toBe(true)
  })
})

describe('RN-033 — COMPRAS não vê valores de mão de obra', () => {
  it('COMPRAS não lê medições, serviços, pagamentos nem relatórios', async () => {
    const rotas = [
      `${V1}/obras/${ALFA.obraNorte}/medicoes`,
      `${V1}/obras/${ALFA.obraNorte}/servicos`,
      `${V1}/obras/${ALFA.obraNorte}/pagamentos`,
      `${V1}/relatorios/fechamento?inicio=2026-11-01&fim=2026-11-30`,
    ]
    for (const rota of rotas) {
      const r = await chamar('GET', rota, { token: comprasA })
      expect(r.status, rota).toBe(403)
      expect(r.corpo.code, rota).toBe('SEM_PERMISSAO')
    }
  })
})

describe('FINANCEIRO', () => {
  it('vê pagamentos e relatórios da própria empresa', async () => {
    expect((await chamar('GET', `${V1}/obras/${ALFA.obraNorte}/pagamentos`, { token: financeiroA })).status).toBe(200)
    expect((await chamar('GET', `${V1}/relatorios/fechamento?inicio=2026-11-01&fim=2026-11-30`, { token: financeiroA })).status).toBe(200)
  })

  it('não aprova medições', async () => {
    const r = await chamar('PATCH', `${V1}/obras/${ALFA.obraNorte}/medicoes/${ALFA.medicaoPendenteNorte}/aprovar`, { token: financeiroA, corpo: {} })
    expect(r.status).toBe(403)
  })
})

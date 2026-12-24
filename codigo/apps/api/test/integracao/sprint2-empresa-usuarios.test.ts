// Sprint 2 — empresa, usuários, convites e escalada de privilégio.
// Duas empresas fictícias (Alfa e Beta) e os cinco perfis do seed.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { caixaDeSaidaTeste } from '../../src/lib/email'
import { bancoServiceRole, chamar, fecharApp, lista, loginCodigo, novoIp, type Resposta } from './apoio'
import { ALFA, BETA, SENHA_TESTE } from './dados'

const V1 = '/api/v1'
afterAll(fecharApp)

async function tokenEmail(email: string, senha = SENHA_TESTE): Promise<string> {
  const r = await chamar('POST', `${V1}/auth/login`, { corpo: { email, senha }, ip: novoIp() })
  expect(r.status, `${email}: ${JSON.stringify(r.corpo)}`).toBe(200)
  return (r.corpo.data as { access_token: string }).access_token
}
function tokenDoConvite(para: string): string {
  const msg = [...caixaDeSaidaTeste].reverse().find((m) => m.para === para && m.html.includes('/convite?token='))
  const m = msg?.html.match(/\/convite\?token=([A-Za-z0-9_%-]+)/)
  if (!m) throw new Error(`sem e-mail de convite para ${para}`)
  return decodeURIComponent(m[1]!)
}
function emailUnico(prefixo: string) {
  return `${prefixo}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@teste.local`
}

let gestorA: string
let gestorB: string
let financeiroA: string
let comprasA: string
let eng1: string
let func1: string

beforeAll(async () => {
  gestorA = await tokenEmail(ALFA.gestor.email)
  gestorB = await tokenEmail(BETA.gestor.email)
  financeiroA = await tokenEmail(ALFA.financeiro.email)
  comprasA = await tokenEmail(ALFA.compras.email)
  eng1 = (await loginCodigo(ALFA.eng1.codigo)).access_token
  func1 = (await loginCodigo(ALFA.func1.codigo)).access_token
})

describe('Cadastro de engenheiro com Auth local', () => {
  it('cria conta de campo, autentica, isola a empresa e revoga o acesso', async () => {
    const rota = V1 + '/engenheiros'
    const corpo = { nome: 'Engenheira de teste' }
    expect((await chamar('POST', rota, { token: financeiroA, corpo })).status).toBe(403)
    const criado = await chamar('POST', rota, { token: gestorA, corpo })
    expect(criado.status).toBe(201)
    const { id, codigo_acesso } = criado.corpo.data as { id: string; codigo_acesso: string }
    expect(Boolean(id && codigo_acesso?.startsWith('ENG-'))).toBe(true)
    const entrar = () => chamar('POST', V1 + '/auth/token-login', { corpo: { token: codigo_acesso }, ip: novoIp() })
    const login = await entrar()
    expect(login.status).toBe(200)
    const sessao = login.corpo.data as { access_token: string; usuario: { id: string; perfil: string; empresa_id: string } }
    expect(sessao.usuario).toMatchObject({ id, perfil: 'ENGENHEIRO', empresa_id: ALFA.empresa })
    const usuarios = await chamar('GET', V1 + '/usuarios', { token: gestorA })
    expect(JSON.stringify(usuarios.corpo).includes(codigo_acesso)).toBe(false)
    expect(lista<{ id: string }>(usuarios).some(u => u.id === id)).toBe(true)
    const revogar = rota + '/' + id + '/revogar-codigo'
    expect((await chamar('POST', revogar, { token: gestorB })).status).toBe(404)
    expect((await chamar('POST', revogar, { token: gestorA })).status).toBe(204)
    expect((await entrar()).status).toBe(401)
    expect((await chamar('GET', V1 + '/auth/eu', { token: sessao.access_token })).status).toBe(401)
  })
})

describe('Empresa — sempre a do usuário autenticado', () => {
  it('cada perfil vê a própria empresa', async () => {
    for (const t of [gestorA, financeiroA, comprasA, eng1, func1]) {
      const r = await chamar('GET', `${V1}/empresa`, { token: t })
      expect(r.status).toBe(200)
      expect((r.corpo.data as { id: string }).id).toBe(ALFA.empresa)
    }
  })

  it('trocar o empresaId na query não muda nada', async () => {
    const r = await chamar('GET', `${V1}/empresa?empresa_id=${BETA.empresa}&id=${BETA.empresa}`, { token: gestorA })
    expect((r.corpo.data as { id: string }).id).toBe(ALFA.empresa)
  })

  it('PATCH ignora empresa_id, id, status e plano enviados pelo cliente', async () => {
    const r = await chamar('PATCH', `${V1}/empresa`, {
      token: gestorA,
      corpo: { nome: 'Construtora Alfa (TESTE)', id: BETA.empresa, empresa_id: BETA.empresa, status: 'cancelado', plano: 'enterprise' },
    })
    expect(r.status).toBe(200)
    expect(r.corpo.data).toMatchObject({ id: ALFA.empresa, status: 'ativo', plano: 'trial' })
    const { data: beta } = await bancoServiceRole().from('empresa').select('nome, status').eq('id', BETA.empresa).single()
    expect(beta).toEqual({ nome: 'Construtora Beta (TESTE)', status: 'ativo' })
  })

  it('só o GESTOR edita a empresa', async () => {
    for (const t of [financeiroA, comprasA, eng1, func1]) {
      const r = await chamar('PATCH', `${V1}/empresa`, { token: t, corpo: { nome: 'Invasão' } })
      expect(r.status).toBe(403)
    }
  })

  it('gestor responsável só pode ser um gestor ATIVO da própria empresa', async () => {
    const r1 = await chamar('PATCH', `${V1}/empresa`, { token: gestorA, corpo: { gestor_responsavel_id: BETA.gestor.id } })
    expect(r1.status).toBe(400)
    const r2 = await chamar('PATCH', `${V1}/empresa`, { token: gestorA, corpo: { gestor_responsavel_id: ALFA.financeiro.id } })
    expect(r2.status).toBe(400)
  })
})

describe('Usuários — gestão só pelo GESTOR e só na própria empresa', () => {
  it('gestor lista só os usuários da própria empresa, sem dados sensíveis', async () => {
    const r = await chamar('GET', `${V1}/usuarios`, { token: gestorA })
    expect(r.status).toBe(200)
    const ids = lista<{ id: string }>(r).map((u) => u.id)
    expect(ids).toEqual(expect.arrayContaining([ALFA.gestor.id, ALFA.eng1.id, ALFA.financeiro.id, ALFA.compras.id]))
    expect(ids).not.toContain(BETA.gestor.id)
    expect(JSON.stringify(r.corpo)).not.toMatch(/codigo_acesso_hash|eng\.brainmaster\.internal/)
  })

  it('demais perfis não gerenciam usuários', async () => {
    for (const t of [financeiroA, comprasA, eng1, func1]) {
      expect((await chamar('GET', `${V1}/usuarios`, { token: t })).status).toBe(403)
      expect((await chamar('PATCH', `${V1}/usuarios/${ALFA.compras.id}`, { token: t, corpo: { nome: 'x x' } })).status).toBe(403)
    }
  })

  it('gestor da Alfa não lê nem edita usuário da Beta (404)', async () => {
    expect((await chamar('GET', `${V1}/usuarios/${BETA.gestor.id}`, { token: gestorA })).status).toBe(404)
    const r = await chamar('PATCH', `${V1}/usuarios/${BETA.eng.id}`, { token: gestorA, corpo: { ativo: false } })
    expect(r.status).toBe(404)
    const { data } = await bancoServiceRole().from('usuario').select('ativo').eq('id', BETA.eng.id).single()
    expect(data?.ativo).toBe(true)
  })

  it('empresa_id no corpo do PATCH é ignorado (usuário não muda de empresa)', async () => {
    const r = await chamar('PATCH', `${V1}/usuarios/${ALFA.compras.id}`, { token: gestorA, corpo: { nome: 'Compras Alfa', empresa_id: BETA.empresa } })
    expect(r.status).toBe(200)
    const { data } = await bancoServiceRole().from('usuario').select('empresa_id').eq('id', ALFA.compras.id).single()
    expect(data?.empresa_id).toBe(ALFA.empresa)
  })
})

describe('Escalada de privilégio', () => {
  it('FINANCEIRO não se promove a GESTOR', async () => {
    const r = await chamar('PATCH', `${V1}/usuarios/${ALFA.financeiro.id}`, { token: financeiroA, corpo: { perfil: 'GESTOR' } })
    expect(r.status).toBe(403)
    const { data } = await bancoServiceRole().from('usuario').select('perfil').eq('id', ALFA.financeiro.id).single()
    expect(data?.perfil).toBe('FINANCEIRO')
  })

  it('ENGENHEIRO não se promove a GESTOR', async () => {
    const r = await chamar('PATCH', `${V1}/usuarios/${ALFA.eng1.id}`, { token: eng1, corpo: { perfil: 'GESTOR' } })
    expect(r.status).toBe(403)
  })

  it('gestor não altera o próprio perfil nem se desativa', async () => {
    const r1 = await chamar('PATCH', `${V1}/usuarios/${ALFA.gestor.id}`, { token: gestorA, corpo: { perfil: 'COMPRAS' } })
    expect(r1.corpo.code).toBe('ALTERACAO_PROPRIA_NAO_PERMITIDA')
    const r2 = await chamar('PATCH', `${V1}/usuarios/${ALFA.gestor.id}`, { token: gestorA, corpo: { ativo: false } })
    expect(r2.corpo.code).toBe('ALTERACAO_PROPRIA_NAO_PERMITIDA')
  })

  it('perfis de código não viram perfis de e-mail (e perfis inválidos são recusados)', async () => {
    expect((await chamar('PATCH', `${V1}/usuarios/${ALFA.eng1.id}`, { token: gestorA, corpo: { perfil: 'GESTOR' } })).status).toBe(400)
    expect((await chamar('PATCH', `${V1}/usuarios/${ALFA.compras.id}`, { token: gestorA, corpo: { perfil: 'ENGENHEIRO' } })).status).toBe(400)
    expect((await chamar('PATCH', `${V1}/usuarios/${ALFA.compras.id}`, { token: gestorA, corpo: { perfil: 'ADMIN' } })).status).toBe(400)
  })

  it('mudar o perfil de alguém encerra as sessões dela; o novo perfil vale no próximo login', async () => {
    const antigo = await tokenEmail(ALFA.compras.email)
    const r = await chamar('PATCH', `${V1}/usuarios/${ALFA.compras.id}`, { token: gestorA, corpo: { perfil: 'FINANCEIRO' } })
    expect(r.status).toBe(200)
    expect((await chamar('GET', `${V1}/auth/eu`, { token: antigo })).corpo.code).toBe('SESSAO_REVOGADA')
    const novo = await tokenEmail(ALFA.compras.email)
    expect(((await chamar('GET', `${V1}/auth/eu`, { token: novo })).corpo.data as { perfil: string }).perfil).toBe('FINANCEIRO')
    // volta ao perfil original
    await chamar('PATCH', `${V1}/usuarios/${ALFA.compras.id}`, { token: gestorA, corpo: { perfil: 'COMPRAS' } })
  })

  it('desativar encerra as sessões e bloqueia login e código; reativar libera', async () => {
    const sessaoEng = await loginCodigo(ALFA.eng2.codigo)
    await chamar('PATCH', `${V1}/usuarios/${ALFA.eng2.id}`, { token: gestorA, corpo: { ativo: false } })
    try {
      expect((await chamar('GET', `${V1}/obras/minhas`, { token: sessaoEng.access_token })).status).toBe(401)
      const r = await chamar('POST', `${V1}/auth/token-login`, { corpo: { token: ALFA.eng2.codigo }, ip: novoIp() })
      expect(r.status).toBe(401)
    } finally {
      await chamar('PATCH', `${V1}/usuarios/${ALFA.eng2.id}`, { token: gestorA, corpo: { ativo: true } })
    }
    expect((await loginCodigo(ALFA.eng2.codigo)).usuario.id).toBe(ALFA.eng2.id)
  })

  it('conta desativada pelo banco: login responde CONTA_INATIVA (só depois da senha certa)', async () => {
    const db = bancoServiceRole()
    await db.from('usuario').update({ ativo: false }).eq('id', BETA.gestor.id)
    try {
      const certa = await chamar('POST', `${V1}/auth/login`, { corpo: { email: BETA.gestor.email, senha: SENHA_TESTE }, ip: novoIp() })
      expect(certa.corpo.code).toBe('CONTA_INATIVA')
      const errada = await chamar('POST', `${V1}/auth/login`, { corpo: { email: BETA.gestor.email, senha: 'errada-123' }, ip: novoIp() })
      expect(errada.corpo.code).toBe('CREDENCIAIS_INVALIDAS')
    } finally {
      await db.from('usuario').update({ ativo: true }).eq('id', BETA.gestor.id)
    }
  })
})

describe('Convites (GESTOR, FINANCEIRO, COMPRAS)', () => {
  it('fluxo completo: convite → e-mail → consulta → aceite na empresa do convite', async () => {
    const email = emailUnico('convidado')
    const criado = await chamar('POST', `${V1}/convites`, { token: gestorA, corpo: { email, perfil: 'FINANCEIRO', nome: 'Convidada' } })
    expect(criado.status).toBe(201)
    expect(JSON.stringify(criado.corpo)).not.toMatch(/token/)
    expect(criado.corpo.data).toMatchObject({ email, perfil: 'FINANCEIRO', situacao: 'pendente' })

    const token = tokenDoConvite(email)
    const previa = await chamar('GET', `${V1}/convites/consultar?token=${encodeURIComponent(token)}`)
    expect(previa.corpo.data).toMatchObject({ empresa: 'Construtora Alfa (TESTE)', email, perfil: 'FINANCEIRO' })

    const aceite = await chamar('POST', `${V1}/convites/aceitar`, { corpo: { token, nome: 'Convidada Alfa', senha: 'SenhaConvite2026' }, ip: novoIp() })
    expect(aceite.status).toBe(201)
    const s = aceite.corpo.data as { access_token: string; usuario: { empresa_id: string; perfil: string } }
    expect(s.usuario).toMatchObject({ empresa_id: ALFA.empresa, perfil: 'FINANCEIRO' })
    expect((await tokenEmail(email, 'SenhaConvite2026')).length).toBeGreaterThan(20)

    const reuso = await chamar('POST', `${V1}/convites/aceitar`, { corpo: { token, nome: 'De Novo', senha: 'SenhaConvite2026' }, ip: novoIp() })
    expect(reuso.corpo.code).toBe('CONVITE_INVALIDO')
  })

  it('empresa_id enviado no convite é ignorado (vale a do gestor)', async () => {
    const email = emailUnico('cruzado')
    await chamar('POST', `${V1}/convites`, { token: gestorA, corpo: { email, perfil: 'COMPRAS', empresa_id: BETA.empresa } })
    const { data } = await bancoServiceRole().from('convite').select('empresa_id').eq('email', email).single()
    expect(data?.empresa_id).toBe(ALFA.empresa)
  })

  it('convite expirado → CONVITE_EXPIRADO; revogado → CONVITE_INVALIDO', async () => {
    const db = bancoServiceRole()
    const expirado = emailUnico('expirado')
    await chamar('POST', `${V1}/convites`, { token: gestorA, corpo: { email: expirado, perfil: 'COMPRAS' } })
    const tExp = tokenDoConvite(expirado)
    await db.from('convite').update({ expira_em: new Date(Date.now() - 60_000).toISOString() }).eq('email', expirado)
    expect((await chamar('POST', `${V1}/convites/aceitar`, { corpo: { token: tExp, nome: 'Atrasado', senha: 'SenhaConvite2026' }, ip: novoIp() })).corpo.code).toBe('CONVITE_EXPIRADO')

    const revogado = emailUnico('revogado')
    const c = await chamar('POST', `${V1}/convites`, { token: gestorA, corpo: { email: revogado, perfil: 'COMPRAS' } })
    const tRev = tokenDoConvite(revogado)
    expect((await chamar('DELETE', `${V1}/convites/${(c.corpo.data as { id: string }).id}`, { token: gestorA })).status).toBe(204)
    expect((await chamar('POST', `${V1}/convites/aceitar`, { corpo: { token: tRev, nome: 'Revogado', senha: 'SenhaConvite2026' }, ip: novoIp() })).corpo.code).toBe('CONVITE_INVALIDO')
  })

  it('reenviar convite invalida o link anterior', async () => {
    const email = emailUnico('reenvio')
    await chamar('POST', `${V1}/convites`, { token: gestorA, corpo: { email, perfil: 'COMPRAS' } })
    const primeiro = tokenDoConvite(email)
    await chamar('POST', `${V1}/convites`, { token: gestorA, corpo: { email, perfil: 'COMPRAS' } })
    expect((await chamar('POST', `${V1}/convites/aceitar`, { corpo: { token: primeiro, nome: 'Antigo', senha: 'SenhaConvite2026' }, ip: novoIp() })).corpo.code).toBe('CONVITE_INVALIDO')
  })

  it('dois aceites simultâneos do mesmo convite criam UMA conta', async () => {
    const email = emailUnico('corrida')
    await chamar('POST', `${V1}/convites`, { token: gestorA, corpo: { email, perfil: 'COMPRAS' } })
    const token = tokenDoConvite(email)
    const [a, b] = await Promise.all([
      chamar('POST', `${V1}/convites/aceitar`, { corpo: { token, nome: 'Corrida A', senha: 'SenhaConvite2026' }, ip: novoIp() }),
      chamar('POST', `${V1}/convites/aceitar`, { corpo: { token, nome: 'Corrida B', senha: 'SenhaConvite2026' }, ip: novoIp() }),
    ])
    expect([a.status, b.status].sort()).toEqual([201, 400])
    const { count } = await bancoServiceRole().from('usuario').select('id', { count: 'exact', head: true }).eq('email', email)
    expect(count).toBe(1)
  })

  it('perfis de código e e-mails já cadastrados não recebem convite', async () => {
    expect((await chamar('POST', `${V1}/convites`, { token: gestorA, corpo: { email: emailUnico('eng'), perfil: 'ENGENHEIRO' } })).status).toBe(400)
    expect((await chamar('POST', `${V1}/convites`, { token: gestorA, corpo: { email: emailUnico('func'), perfil: 'FUNCIONARIO' } })).status).toBe(400)
    const r = await chamar('POST', `${V1}/convites`, { token: gestorA, corpo: { email: BETA.gestor.email, perfil: 'COMPRAS' } })
    expect(r.corpo.code).toBe('EMAIL_JA_CADASTRADO')
  })

  it('só o gestor convida; gestor da Beta não vê nem revoga convites da Alfa', async () => {
    // login novo de COMPRAS: o teste de mudança de perfil encerrou as sessões dela
    const comprasNovo = await tokenEmail(ALFA.compras.email)
    for (const t of [financeiroA, comprasNovo, eng1, func1]) {
      expect((await chamar('POST', `${V1}/convites`, { token: t, corpo: { email: emailUnico('x'), perfil: 'COMPRAS' } })).status).toBe(403)
    }
    const email = emailUnico('isolado')
    const c = await chamar('POST', `${V1}/convites`, { token: gestorA, corpo: { email, perfil: 'COMPRAS' } })
    const idA = (c.corpo.data as { id: string }).id
    const listaB = await chamar('GET', `${V1}/convites`, { token: gestorB })
    expect(lista<{ id: string }>(listaB).map((x) => x.id)).not.toContain(idA)
    expect((await chamar('DELETE', `${V1}/convites/${idA}`, { token: gestorB })).status).toBe(404)
    expect((await chamar('GET', `${V1}/convites`, { token: gestorA })).corpo.data).toEqual(expect.arrayContaining([expect.objectContaining({ id: idA, situacao: 'pendente' })]))
  })

  it('token de convite inválido ou adulterado é recusado', async () => {
    const r: Resposta = await chamar('POST', `${V1}/convites/aceitar`, { corpo: { token: 'A'.repeat(43), nome: 'Ninguém', senha: 'SenhaConvite2026' }, ip: novoIp() })
    expect(r.corpo.code).toBe('CONVITE_INVALIDO')
  })
})

describe('Códigos FUN/ENG — revogação e reutilização', () => {
  it('revogar o código do engenheiro: sessões caem e o código não entra mais', async () => {
    const s = await loginCodigo(BETA.eng.codigo)
    expect((await chamar('POST', `${V1}/engenheiros/${BETA.eng.id}/revogar-codigo`, { token: gestorB })).status).toBe(204)
    expect((await chamar('GET', `${V1}/obras/minhas`, { token: s.access_token })).corpo.code).toBe('SESSAO_REVOGADA')
    expect((await chamar('POST', `${V1}/auth/token-login`, { corpo: { token: BETA.eng.codigo }, ip: novoIp() })).status).toBe(401)
  })

  it('revogar o código do funcionário: o código não entra mais', async () => {
    const s = await loginCodigo(BETA.func1.codigo)
    expect((await chamar('POST', `${V1}/funcionarios/${BETA.func1.id}/revogar-codigo`, { token: gestorB })).status).toBe(204)
    expect((await chamar('GET', `${V1}/funcionarios/me`, { token: s.access_token })).corpo.code).toBe('SESSAO_REVOGADA')
    expect((await chamar('POST', `${V1}/auth/token-login`, { corpo: { token: BETA.func1.codigo }, ip: novoIp() })).status).toBe(401)
  })

  it('gestor da Alfa não revoga código de engenheiro/funcionário da Beta', async () => {
    expect((await chamar('POST', `${V1}/engenheiros/${BETA.eng.id}/revogar-codigo`, { token: gestorA })).status).toBe(404)
    expect((await chamar('POST', `${V1}/funcionarios/${BETA.func1.id}/revogar-codigo`, { token: gestorA })).status).toBe(404)
  })
})

describe('Pelo caminho real do banco (PostgREST + anon key)', () => {
  it('anon não executa a conferência de senha (42501, sem derrubar o banco)', async () => {
    const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/rpc/bm_verificar_senha`, {
      method: 'POST',
      headers: { apikey: process.env.SUPABASE_ANON_KEY!, Authorization: `Bearer ${process.env.SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_email: ALFA.gestor.email, p_senha: SENHA_TESTE }),
    })
    const corpo = (await r.json()) as { code?: string }
    expect(corpo.code).toBe('42501')
    const saude = await chamar('GET', '/health')
    expect(saude.corpo.banco).toBe('ok')
  })
})

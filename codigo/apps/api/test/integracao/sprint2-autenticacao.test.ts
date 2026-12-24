// Sprint 2 — autenticação por e-mail emitida pela API (ADR-010), sessões,
// recuperação de senha, cadastro, conta e empresa inativas.
import { createClient } from '@supabase/supabase-js'
import { afterAll, describe, expect, it } from 'vitest'
import { caixaDeSaidaTeste } from '../../src/lib/email'
import { bancoServiceRole, chamar, fecharApp, novoIp, type Resposta } from './apoio'
import { ALFA, BETA, SENHA_TESTE } from './dados'

const V1 = '/api/v1'
afterAll(fecharApp)

interface Sessao {
  access_token: string
  refresh_token: string
  expires_in: number
  usuario: { id: string; empresa_id: string; perfil: string; sessao_id: string }
}

async function login(email: string, senha = SENHA_TESTE, ip = novoIp()): Promise<Resposta> {
  return chamar('POST', `${V1}/auth/login`, { corpo: { email, senha }, ip })
}
async function sessao(email: string, senha = SENHA_TESTE): Promise<Sessao> {
  const r = await login(email, senha)
  expect(r.status, JSON.stringify(r.corpo)).toBe(200)
  return r.corpo.data as Sessao
}
function tokenDoEmail(para: string, caminho: 'redefinir-senha' | 'convite'): string | null {
  const msg = [...caixaDeSaidaTeste].reverse().find((m) => m.para === para && m.html.includes(`/${caminho}?token=`))
  const m = msg?.html.match(new RegExp(`/${caminho}\\?token=([A-Za-z0-9_%-]+)`))
  return m ? decodeURIComponent(m[1]!) : null
}

describe('Login por e-mail e senha', () => {
  it('login correto devolve sessão da API (access 1 h + refresh), não do Supabase', async () => {
    const s = await sessao(ALFA.gestor.email)
    const payload = JSON.parse(Buffer.from(s.access_token.split('.')[1]!, 'base64url').toString()) as Record<string, unknown>
    expect(payload).toMatchObject({ iss: 'brain-master-api', aud: 'brain-master-app', sub: ALFA.gestor.id, tipo: 'usuario' })
    expect((payload.exp as number) - (payload.iat as number)).toBe(3600)
    expect(s.refresh_token).toMatch(/^[0-9a-f-]{36}\.[A-Za-z0-9_-]{40,}$/)
    expect(s.usuario).toMatchObject({ id: ALFA.gestor.id, empresa_id: ALFA.empresa, perfil: 'GESTOR' })
  })

  it('e-mail é aceito com maiúsculas e espaços', async () => {
    expect((await login(`  ${ALFA.financeiro.email.toUpperCase()} `)).status).toBe(200)
  })

  it('senha incorreta e usuário inexistente recebem a MESMA resposta', async () => {
    const errada = await login(ALFA.gestor.email, 'senha-errada-123')
    const inexistente = await login('ninguem@teste.local', 'senha-errada-123')
    expect(errada.status).toBe(401)
    expect(inexistente.status).toBe(401)
    expect(errada.corpo).toEqual(inexistente.corpo)
    expect(errada.corpo.code).toBe('CREDENCIAIS_INVALIDAS')
  })

  it('5 senhas erradas bloqueiam (e-mail + IP), mesmo com a senha certa depois; outro IP entra', async () => {
    const ip = novoIp()
    for (let i = 0; i < 5; i++) expect((await login(ALFA.compras.email, 'senha-errada-123', ip)).status).toBe(401)
    const bloqueado = await login(ALFA.compras.email, SENHA_TESTE, ip)
    expect(bloqueado.status).toBe(429)
    expect(bloqueado.corpo.code).toBe('MUITAS_TENTATIVAS')
    expect((await login(ALFA.compras.email, SENHA_TESTE, novoIp())).status).toBe(200)
  })

  it('20 falhas do mesmo IP (e-mails variados) bloqueiam o IP', async () => {
    const ip = novoIp()
    for (let i = 0; i < 20; i++) await login(`tentativa${i}@teste.local`, 'x', ip)
    expect((await login(BETA.gestor.email, SENHA_TESTE, ip)).status).toBe(429)
  })

  it('/auth/eu devolve o perfil sem dados sensíveis', async () => {
    const s = await sessao(ALFA.gestor.email)
    const r = await chamar('GET', `${V1}/auth/eu`, { token: s.access_token })
    expect(r.status).toBe(200)
    expect(r.corpo.data).toMatchObject({
      id: ALFA.gestor.id,
      tipo: 'usuario',
      email: ALFA.gestor.email,
      perfil: 'GESTOR',
      empresa: { id: ALFA.empresa, status: 'ativo' },
      conta: { ativa: true },
      sessao_id: s.usuario.sessao_id,
    })
    const permissoes = (r.corpo.data as { permissoes: string[] }).permissoes
    expect(permissoes).toContain('usuarios.gerenciar')
    expect(JSON.stringify(r.corpo)).not.toMatch(/codigo_acesso_hash|encrypted_password|refresh_hash|token_hash/)
  })

  it('/auth/eu reflete a matriz: FINANCEIRO e COMPRAS sem gerência de usuários', async () => {
    for (const [email, deve, naoDeve] of [
      [ALFA.financeiro.email, 'pagamentos.gerenciar', 'usuarios.gerenciar'],
      [ALFA.compras.email, 'materiais.ver', 'medicoes.ver'],
    ] as const) {
      const s = await sessao(email)
      const p = ((await chamar('GET', `${V1}/auth/eu`, { token: s.access_token })).corpo.data as { permissoes: string[] }).permissoes
      expect(p, email).toContain(deve)
      expect(p, email).not.toContain(naoDeve)
    }
  })
})

describe('IP do cliente repassado pelo BFF do web', () => {
  const tentar = (ipReal: string, cabecalhos: Record<string, string>, ipConexao: string) =>
    chamar('POST', `${V1}/auth/login`, { corpo: { email: BETA.gestor.email, senha: 'senha-errada-1' }, ip: ipConexao, headers: { 'x-bm-ip-cliente': ipReal, ...cabecalhos } })

  it('com o segredo do BFF, cada cliente do web tem o próprio limite (um não bloqueia o outro)', async () => {
    const servidorDoWeb = novoIp()
    const bff = { 'x-bm-bff': process.env.BFF_SEGREDO! }
    const atacante = novoIp()
    for (let i = 0; i < 5; i++) await tentar(atacante, bff, servidorDoWeb)
    expect((await tentar(atacante, bff, servidorDoWeb)).status).toBe(429)
    // outro usuário do web, mesmo servidor de origem: não está bloqueado
    const legitimo = await chamar('POST', `${V1}/auth/login`, {
      corpo: { email: BETA.gestor.email, senha: SENHA_TESTE }, ip: servidorDoWeb, headers: { ...bff, 'x-bm-ip-cliente': novoIp() },
    })
    expect(legitimo.status).toBe(200)
  })

  it('sem o segredo (ou com segredo errado), o IP informado é ignorado — não dá para fugir do bloqueio', async () => {
    const conexao = novoIp()
    for (let i = 0; i < 5; i++) await tentar(novoIp(), { 'x-bm-bff': 'segredo-errado-qualquer-coisa-1234567890' }, conexao)
    const r = await tentar(novoIp(), { 'x-bm-bff': 'segredo-errado-qualquer-coisa-1234567890' }, conexao)
    expect(r.status).toBe(429)
  })
})

describe('Token do Supabase não é mais aceito (um mecanismo só)', () => {
  it('JWT real do Supabase Auth (anon key + senha certa) → 401 TOKEN_INVALIDO', async () => {
    const anonKey = process.env.SUPABASE_ANON_KEY
    expect(anonKey, 'SUPABASE_ANON_KEY do Supabase local').toBeTruthy()
    const sb = createClient(process.env.SUPABASE_URL!, anonKey!, { auth: { persistSession: false } })
    const { data, error } = await sb.auth.signInWithPassword({ email: ALFA.gestor.email, password: SENHA_TESTE })
    expect(error).toBeNull()
    const r = await chamar('GET', `${V1}/obras`, { token: data.session!.access_token })
    expect(r.status).toBe(401)
    expect(r.corpo.code).toBe('TOKEN_INVALIDO')
  })
})

describe('Renovação e revogação de sessão', () => {
  it('refresh válido renova com rotação; o antigo reutilizado revoga a sessão inteira', async () => {
    const s = await sessao(ALFA.financeiro.email)
    const r1 = await chamar('POST', `${V1}/auth/sessao/renovar`, { corpo: { refresh_token: s.refresh_token } })
    expect(r1.status).toBe(200)
    const nova = r1.corpo.data as Sessao
    expect(nova.refresh_token).not.toBe(s.refresh_token)
    expect((await chamar('GET', `${V1}/auth/eu`, { token: nova.access_token })).status).toBe(200)

    const reuso = await chamar('POST', `${V1}/auth/sessao/renovar`, { corpo: { refresh_token: s.refresh_token } })
    expect(reuso.corpo.code).toBe('SESSAO_REVOGADA')
    expect((await chamar('GET', `${V1}/auth/eu`, { token: nova.access_token })).corpo.code).toBe('SESSAO_REVOGADA')
    expect((await chamar('POST', `${V1}/auth/sessao/renovar`, { corpo: { refresh_token: nova.refresh_token } })).corpo.code).toBe('SESSAO_REVOGADA')
  })

  it('/auth/refresh (nome antigo) é o mesmo mecanismo', async () => {
    const s = await sessao(ALFA.financeiro.email)
    const r = await chamar('POST', `${V1}/auth/refresh`, { corpo: { refresh_token: s.refresh_token } })
    expect(r.status).toBe(200)
    expect((r.corpo.data as Sessao).usuario.sessao_id).toBe(s.usuario.sessao_id)
  })

  it('logout revoga: access e refresh daquela sessão deixam de valer', async () => {
    const s = await sessao(ALFA.financeiro.email)
    expect((await chamar('POST', `${V1}/auth/logout`, { token: s.access_token })).status).toBe(204)
    expect((await chamar('GET', `${V1}/auth/eu`, { token: s.access_token })).corpo.code).toBe('SESSAO_REVOGADA')
    expect((await chamar('POST', `${V1}/auth/sessao/renovar`, { corpo: { refresh_token: s.refresh_token } })).corpo.code).toBe('SESSAO_REVOGADA')
  })

  it('encerrar todas as sessões derruba os outros aparelhos também', async () => {
    const celular = await sessao(BETA.gestor.email)
    const computador = await sessao(BETA.gestor.email)
    expect((await chamar('POST', `${V1}/auth/sessoes/encerrar-todas`, { token: computador.access_token })).status).toBe(204)
    expect((await chamar('GET', `${V1}/auth/eu`, { token: celular.access_token })).corpo.code).toBe('SESSAO_REVOGADA')
    expect((await chamar('GET', `${V1}/auth/eu`, { token: computador.access_token })).corpo.code).toBe('SESSAO_REVOGADA')
  })

  it('requisição sem token é bloqueada em todas as rotas novas', async () => {
    for (const [m, rota] of [['GET', '/auth/eu'], ['GET', '/empresa'], ['GET', '/usuarios'], ['POST', '/convites'], ['GET', '/convites']] as const) {
      const r = await chamar(m, `${V1}${rota}`)
      expect(r.status, rota).toBe(401)
      expect(r.corpo.code, rota).toBe('TOKEN_AUSENTE')
    }
  })
})

describe('Recuperação de senha', () => {
  const email = ALFA.compras.email

  it('resposta idêntica para e-mail cadastrado e inexistente; só o cadastrado recebe e-mail', async () => {
    const antes = caixaDeSaidaTeste.length
    const existe = await chamar('POST', `${V1}/auth/senha/recuperar`, { corpo: { email }, ip: novoIp() })
    const naoExiste = await chamar('POST', `${V1}/auth/senha/recuperar`, { corpo: { email: 'fantasma@teste.local' }, ip: novoIp() })
    expect(existe.status).toBe(202)
    expect(naoExiste.status).toBe(202)
    expect(existe.corpo).toEqual(naoExiste.corpo)
    const novos = caixaDeSaidaTeste.slice(antes)
    expect(novos.map((m) => m.para)).toEqual([email])
    expect(tokenDoEmail(email, 'redefinir-senha')).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })

  it('o token fica só como hash no banco', async () => {
    const token = tokenDoEmail(email, 'redefinir-senha')!
    const { data } = await bancoServiceRole().from('recuperacao_senha').select('token_hash').eq('usuario_id', ALFA.compras.id)
    expect(JSON.stringify(data)).not.toContain(token)
  })

  it('senha fraca é recusada', async () => {
    const token = tokenDoEmail(email, 'redefinir-senha')!
    const r = await chamar('POST', `${V1}/auth/senha/redefinir`, { corpo: { token, nova_senha: 'curta' } })
    expect(r.status).toBe(400)
  })

  it('redefinir troca a senha, encerra as sessões e o link não pode ser reutilizado', async () => {
    const aberta = await sessao(email)
    const token = tokenDoEmail(email, 'redefinir-senha')!
    const novaSenha = 'NovaSenhaForte2026'

    const r = await chamar('POST', `${V1}/auth/senha/redefinir`, { corpo: { token, nova_senha: novaSenha } })
    expect(r.status).toBe(204)
    expect((await chamar('GET', `${V1}/auth/eu`, { token: aberta.access_token })).corpo.code).toBe('SESSAO_REVOGADA')
    expect((await login(email, SENHA_TESTE)).status).toBe(401)
    expect((await login(email, novaSenha)).status).toBe(200)

    const reuso = await chamar('POST', `${V1}/auth/senha/redefinir`, { corpo: { token, nova_senha: 'OutraSenhaForte2026' } })
    expect(reuso.status).toBe(400)
    expect(reuso.corpo.code).toBe('TOKEN_RECUPERACAO_INVALIDO')

    // volta a senha de teste para os outros arquivos
    await chamar('POST', `${V1}/auth/senha/recuperar`, { corpo: { email }, ip: novoIp() })
    const t2 = tokenDoEmail(email, 'redefinir-senha')!
    await chamar('POST', `${V1}/auth/senha/redefinir`, { corpo: { token: t2, nova_senha: SENHA_TESTE } })
  })

  it('link expirado é recusado', async () => {
    await chamar('POST', `${V1}/auth/senha/recuperar`, { corpo: { email: ALFA.financeiro.email }, ip: novoIp() })
    const token = tokenDoEmail(ALFA.financeiro.email, 'redefinir-senha')!
    await bancoServiceRole().from('recuperacao_senha').update({ expira_em: new Date(Date.now() - 60_000).toISOString() }).eq('usuario_id', ALFA.financeiro.id).is('usado_em', null)
    const r = await chamar('POST', `${V1}/auth/senha/redefinir`, { corpo: { token, nova_senha: 'SenhaNovaValida2026' } })
    expect(r.corpo.code).toBe('TOKEN_RECUPERACAO_INVALIDO')
  })

  it('pedir um novo link invalida o anterior', async () => {
    await chamar('POST', `${V1}/auth/senha/recuperar`, { corpo: { email: BETA.gestor.email }, ip: novoIp() })
    const primeiro = tokenDoEmail(BETA.gestor.email, 'redefinir-senha')!
    await chamar('POST', `${V1}/auth/senha/recuperar`, { corpo: { email: BETA.gestor.email }, ip: novoIp() })
    const r = await chamar('POST', `${V1}/auth/senha/redefinir`, { corpo: { token: primeiro, nova_senha: 'SenhaNovaValida2026' } })
    expect(r.corpo.code).toBe('TOKEN_RECUPERACAO_INVALIDO')
  })
})

describe('Cadastro de empresa', () => {
  const email = `cadastro.${Date.now()}@teste.local`

  it('cria empresa + gestor responsável e já devolve a sessão', async () => {
    const r = await chamar('POST', `${V1}/auth/cadastro`, {
      corpo: { nome_empresa: 'Construtora Gama (TESTE)', nome_gestor: 'Gestora Gama', email, senha: 'SenhaGama2026' },
      ip: novoIp(),
    })
    expect(r.status).toBe(201)
    const s = r.corpo.data as Sessao
    expect(s.usuario.perfil).toBe('GESTOR')
    const empresa = await chamar('GET', `${V1}/empresa`, { token: s.access_token })
    expect(empresa.corpo.data).toMatchObject({ nome: 'Construtora Gama (TESTE)', status: 'ativo', gestor_responsavel: { id: s.usuario.id } })
    // a empresa nova não enxerga nada das outras
    const obras = await chamar('GET', `${V1}/obras`, { token: s.access_token })
    expect(obras.corpo.data).toEqual([])
  })

  it('e-mail já cadastrado → 409', async () => {
    const r = await chamar('POST', `${V1}/auth/cadastro`, {
      corpo: { nome_empresa: 'Outra', nome_gestor: 'Outro', email, senha: 'SenhaGama2026' },
      ip: novoIp(),
    })
    expect(r.status).toBe(409)
    expect(r.corpo.code).toBe('EMAIL_JA_CADASTRADO')
  })

  it('senha fraca → 400', async () => {
    const r = await chamar('POST', `${V1}/auth/cadastro`, {
      corpo: { nome_empresa: 'Fraca', nome_gestor: 'Fraco', email: `fraca.${Date.now()}@teste.local`, senha: 'semnumeros' },
      ip: novoIp(),
    })
    expect(r.status).toBe(400)
  })
})

describe('Empresa suspensa', () => {
  it('bloqueia tokens existentes, login e renovação; reativar libera', async () => {
    const db = bancoServiceRole()
    const s = await sessao(BETA.gestor.email)
    await db.from('empresa').update({ status: 'suspenso' }).eq('id', BETA.empresa)
    try {
      const eu = await chamar('GET', `${V1}/auth/eu`, { token: s.access_token })
      expect(eu.status).toBe(403)
      expect(eu.corpo.code).toBe('EMPRESA_INATIVA')
      expect((await login(BETA.gestor.email)).corpo.code).toBe('EMPRESA_INATIVA')
      expect((await chamar('POST', `${V1}/auth/token-login`, { corpo: { token: BETA.eng.codigo }, ip: novoIp() })).status).toBe(401)
    } finally {
      await db.from('empresa').update({ status: 'ativo' }).eq('id', BETA.empresa)
    }
    expect((await login(BETA.gestor.email)).status).toBe(200)
  })
})

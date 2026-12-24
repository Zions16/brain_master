// Central de Importação — análise e revisão pela API (2026-12-10).
// Prova: (1) nada entra no núcleo contratual sem decisão humana; (2) isolamento entre
// empresas; (3) só o GESTOR envia/vê/decide; (4) arquivo inválido não deixa rastro;
// (5) duplicidade bloqueada; (6) decisão registrada no histórico e definitiva.
import { createHash } from 'crypto'
import { readFileSync } from 'fs'
import path from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { bancoServiceRole, chamar, fecharApp, lista, loginCodigo, loginEmail } from './apoio'
import { ALFA, BETA } from './dados'

const V1 = '/api/v1/importacoes'
const FIXTURE = path.resolve(__dirname, '../../../../packages/importacao/test/fixtures/boletim-exemplo-anonimo.xlsx')
const bytes = readFileSync(FIXTURE)
const conteudo = bytes.toString('base64')
const sha256 = createHash('sha256').update(bytes).digest('hex')
const envio = { nome: 'boletim-exemplo-anonimo.xlsx', conteudo_base64: conteudo }

let gestorA: string
let gestorB: string
let importacaoA: string

async function contar(tabela: string, empresaId: string): Promise<number> {
  const { count, error } = await bancoServiceRole().from(tabela).select('*', { count: 'exact', head: true }).eq('empresa_id', empresaId)
  if (error) throw new Error(`${tabela}: ${error.message}`)
  return count ?? 0
}
const NUCLEO = ['cliente', 'contrato', 'local', 'contrato_item', 'boletim_medicao', 'boletim_item', 'documento_fiscal']

beforeAll(async () => {
  gestorA = await loginEmail(ALFA.gestor.email)
  gestorB = await loginEmail(BETA.gestor.email)
})
afterAll(fecharApp)

describe('envio para análise (sem gravação no núcleo contratual)', () => {
  it('gestor envia o boletim: análise guardada em revisão, com origem e hash', async () => {
    const r = await chamar('POST', V1, { token: gestorA, corpo: envio })
    expect(r.status).toBe(201)
    const d = r.corpo.data as Record<string, unknown> & { analise: Record<string, unknown> }
    importacaoA = d.id as string
    expect(d).toMatchObject({
      status: 'em_revisao',
      tipo_documento: 'boletim_medicao',
      pronto_para_aprovar: false, // obra e contratante ausentes na planilha
      arquivo: { nome: envio.nome, formato: 'xlsx', tamanho: bytes.byteLength, sha256 },
      resumo: { locais: 2, itens: 34 },
      decidido_em: null,
    })
    expect(d.analise).toMatchObject({ validacao: { totais: { valorPeriodo: '92167.50', valorContratado: '1346765.07' } } })
  })

  it('nenhum registro entrou em cliente, contrato, bloco, itens, boletim ou NF', async () => {
    for (const t of NUCLEO) expect(await contar(t, ALFA.empresa), t).toBe(0)
  })

  it('o conteúdo do arquivo não é guardado na análise (só hash, nomes e origens)', async () => {
    const { data } = await bancoServiceRole().from('importacao').select('analise').eq('id', importacaoA).single()
    const texto = JSON.stringify(data)
    expect(texto).not.toContain(conteudo.slice(0, 200))
    expect(texto.length).toBeLessThan(bytes.byteLength * 4)
  })

  it('o mesmo arquivo não entra duas vezes na mesma empresa', async () => {
    const r = await chamar('POST', V1, { token: gestorA, corpo: { ...envio, nome: 'outro-nome.xlsx' } })
    expect(r.status).toBe(409)
    expect(r.corpo.code).toBe('ARQUIVO_JA_ENVIADO')
    expect(await contar('arquivo', ALFA.empresa)).toBe(1)
  })
})

describe('isolamento entre empresas', () => {
  it('gestor da Beta não vê, não lista e não descarta a importação da Alfa', async () => {
    const ver = await chamar('GET', `${V1}/${importacaoA}`, { token: gestorB })
    expect(ver.status).toBe(404)
    expect(JSON.stringify(ver.corpo)).not.toContain('BLOCO')
    expect(lista(await chamar('GET', V1, { token: gestorB })).map((i) => (i as { id: string }).id)).not.toContain(importacaoA)
    const descartar = await chamar('POST', `${V1}/${importacaoA}/descartar`, { token: gestorB, corpo: { motivo: 'tentativa de outra empresa' } })
    expect(descartar.status).toBe(404)
  })

  it('a Beta pode enviar o mesmo arquivo: duplicidade é por empresa', async () => {
    const r = await chamar('POST', V1, { token: gestorB, corpo: envio })
    expect(r.status).toBe(201)
    expect(await contar('arquivo', BETA.empresa)).toBe(1)
    expect(lista(await chamar('GET', V1, { token: gestorA }))).toHaveLength(1)
  })
})

describe('permissões por perfil', () => {
  it('FINANCEIRO, ENGENHEIRO, COMPRAS e FUNCIONARIO não enviam nem veem importações', async () => {
    const tokens = [
      await loginEmail(ALFA.financeiro.email),
      await loginEmail(ALFA.compras.email),
      (await loginCodigo(ALFA.eng1.codigo)).access_token,
      (await loginCodigo(ALFA.func1.codigo)).access_token,
    ]
    for (const token of tokens) {
      expect((await chamar('POST', V1, { token, corpo: envio })).status).toBe(403)
      expect((await chamar('GET', V1, { token })).status).toBe(403)
      expect((await chamar('GET', `${V1}/${importacaoA}`, { token })).status).toBe(403)
    }
  })

  it('sem sessão: 401', async () => {
    expect((await chamar('GET', V1)).status).toBe(401)
    expect((await chamar('POST', V1, { corpo: envio })).status).toBe(401)
  })
})

describe('arquivo inválido é recusado sem deixar rastro', () => {
  it('PDF (ainda não suportado), CSV que não é boletim e base64 inválido', async () => {
    const antes = await contar('arquivo', ALFA.empresa)
    const pdf = await chamar('POST', V1, { token: gestorA, corpo: { nome: 'nota.pdf', conteudo_base64: Buffer.from('%PDF-1.7\n1 0 obj').toString('base64') } })
    expect(pdf.status).toBe(422)
    expect(pdf.corpo.code).toBe('ARQUIVO_RECUSADO')
    const csv = await chamar('POST', V1, { token: gestorA, corpo: { nome: 'lista.csv', conteudo_base64: Buffer.from('nome;idade\nAna;30').toString('base64') } })
    expect(csv.status).toBe(422)
    const invalido = await chamar('POST', V1, { token: gestorA, corpo: { nome: 'x.xlsx', conteudo_base64: '***' } })
    expect(invalido.status).toBe(400)
    const nomeComCaminho = await chamar('POST', V1, { token: gestorA, corpo: { ...envio, nome: '../../etc/passwd' } })
    expect(nomeComCaminho.status).toBe(400)
    expect(await contar('arquivo', ALFA.empresa)).toBe(antes)
  })
})

describe('decisão humana: descarte com motivo, definitivo e auditado', () => {
  it('descartar exige motivo', async () => {
    const r = await chamar('POST', `${V1}/${importacaoA}/descartar`, { token: gestorA, corpo: {} })
    expect(r.status).toBe(400)
  })

  it('descarta, registra quem decidiu e não aceita nova decisão', async () => {
    const r = await chamar('POST', `${V1}/${importacaoA}/descartar`, { token: gestorA, corpo: { motivo: 'Planilha sem obra e contratante' } })
    expect(r.status).toBe(200)
    expect(r.corpo.data).toMatchObject({ status: 'descartada', decidido_por: ALFA.gestor.id, motivo_descarte: 'Planilha sem obra e contratante' })
    const de_novo = await chamar('POST', `${V1}/${importacaoA}/descartar`, { token: gestorA, corpo: { motivo: 'outra vez' } })
    expect(de_novo.status).toBe(409)
    expect(de_novo.corpo.code).toBe('IMPORTACAO_JA_DECIDIDA')
  })

  it('histórico append-only registra envio e descarte, com o usuário', async () => {
    const { data } = await bancoServiceRole()
      .from('auditoria_contratual')
      .select('operacao, usuario_id, depois')
      .eq('registro_id', importacaoA)
      .order('id')
    const linhas = (data ?? []) as { operacao: string; usuario_id: string; depois: Record<string, unknown> }[]
    expect(linhas.map((l) => `${l.operacao}:${String(l.depois.status)}`)).toEqual(['INSERT:em_revisao', 'UPDATE:descartada'])
    expect(linhas.every((l) => l.usuario_id === ALFA.gestor.id)).toBe(true)
    expect(linhas.some((l) => 'analise' in l.depois)).toBe(false)
  })

  it('mesmo pela service_role, a importação decidida não muda', async () => {
    const { error } = await bancoServiceRole().from('importacao').update({ status: 'em_revisao' }).eq('id', importacaoA)
    expect(error?.code).toBe('P0001')
  })
})

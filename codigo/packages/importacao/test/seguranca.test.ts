// Caso C — segurança: arquivo inválido é recusado antes de qualquer extração.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { analisarArquivo, detectarFormato, ErroZip, PacoteZip, TAMANHO_MAXIMO_ARQUIVO } from '../src'
import { montarZip, xlsxMinimo } from './apoio/zip'

const FIXTURE = join(__dirname, 'fixtures', 'boletim-exemplo-anonimo.xlsx')
const codigos = (r: { alertas: { codigo: string }[] }) => r.alertas.map((a) => a.codigo)

describe('detecção de formato pelo conteúdo', () => {
  it('reconhece o .xlsx real e aceita', () => {
    const d = detectarFormato(readFileSync(FIXTURE), 'boletim.xlsx')
    expect(d.formato).toBe('xlsx')
    expect(d.aceito).toBe(true)
    expect(d.alertas).toHaveLength(0)
  })

  it('vale o conteúdo quando a extensão mente (e avisa)', () => {
    const d = detectarFormato(readFileSync(FIXTURE), 'boletim.csv', 'text/csv')
    expect(d.formato).toBe('xlsx')
    expect(codigos(d)).toEqual(expect.arrayContaining(['EXTENSAO_DIVERGENTE', 'MIME_DIVERGENTE']))
  })

  it('recusa arquivo vazio e arquivo acima do limite', () => {
    expect(codigos(detectarFormato(new Uint8Array(), 'a.xlsx'))).toEqual(['ARQUIVO_VAZIO'])
    const grande = detectarFormato(new Uint8Array(TAMANHO_MAXIMO_ARQUIVO + 1), 'a.xlsx')
    expect(grande.aceito).toBe(false)
    expect(codigos(grande)).toEqual(['ARQUIVO_GRANDE_DEMAIS'])
  })

  it('recusa planilha com macro (.xlsm disfarçado de .xlsx) e .xlsb', () => {
    const xlsm = xlsxMinimo('', [{ nome: 'xl/vbaProject.bin', dados: 'macro' }])
    const d = detectarFormato(xlsm, 'inofensivo.xlsx')
    expect(d.formato).toBe('xlsm')
    expect(d.aceito).toBe(false)
    expect(codigos(d)).toContain('CONTEUDO_ATIVO')

    const xlsb = montarZip([{ nome: 'xl/workbook.bin', dados: 'bin' }])
    expect(detectarFormato(xlsb, 'a.xlsb')).toMatchObject({ formato: 'xlsb', aceito: false })
  })

  it('PDF, .xls/OLE e Numbers ainda não são extraídos e dizem o que fazer', () => {
    const pdf = detectarFormato(new TextEncoder().encode('%PDF-1.7\n...'), 'nota.pdf')
    expect(pdf).toMatchObject({ formato: 'pdf', aceito: false })
    const ole = detectarFormato(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]), 'velho.xls')
    expect(ole).toMatchObject({ formato: 'xls', aceito: false })
    const numbers = detectarFormato(montarZip([{ nome: 'Index/Document.iwa', dados: 'x' }]), 'p.numbers')
    expect(numbers).toMatchObject({ formato: 'numbers', aceito: false })
    for (const d of [pdf, ole, numbers]) expect(codigos(d)).toEqual(['FORMATO_AINDA_NAO_SUPORTADO'])
  })

  it('recusa binário desconhecido', () => {
    const d = detectarFormato(new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0, 0, 1, 2, 3]), 'a.xlsx')
    expect(d).toMatchObject({ formato: 'desconhecido', aceito: false })
  })
})

describe('ZIP hostil', () => {
  it('zip bomb: taxa de compressão absurda é recusada antes de descompactar', () => {
    const bomba = montarZip([{ nome: 'xl/workbook.xml', dados: new Uint8Array(20 * 1024 * 1024) }])
    const d = detectarFormato(bomba, 'bomba.xlsx')
    expect(d.aceito).toBe(false)
    expect(codigos(d)).toEqual(['LIMITE_EXCEDIDO'])
  })

  it('tamanho declarado mentiroso não estoura a memória', () => {
    const real = new Uint8Array(1024 * 1024)
    const comprimido = deflateRawSync(real)
    const zip = montarZip([{ nome: 'parte.xml', dados: real, tamanhoDeclarado: comprimido.length * 2 }])
    const pacote = new PacoteZip(zip)
    expect(() => pacote.ler('parte.xml')).toThrow(ErroZip)
  })

  it('arquivo protegido por senha é recusado', () => {
    const d = detectarFormato(montarZip([{ nome: 'xl/workbook.xml', dados: 'x', flags: 0x1 }]), 'a.xlsx')
    expect(codigos(d)).toEqual(['ARQUIVO_CRIPTOGRAFADO'])
  })

  it('caminho interno com ".." (zip slip) é recusado', () => {
    const d = detectarFormato(montarZip([{ nome: '../../etc/passwd', dados: 'x' }]), 'a.xlsx')
    expect(codigos(d)).toEqual(['ARQUIVO_CORROMPIDO'])
  })

  it('ZIP truncado é recusado', () => {
    const zip = readFileSync(FIXTURE).subarray(0, 4000)
    expect(detectarFormato(zip, 'a.xlsx').aceito).toBe(false)
  })
})

describe('XML hostil', () => {
  it('DOCTYPE com entidade externa (XXE) é recusado e nada é lido', () => {
    const xxe = xlsxMinimo('', [], '<?xml version="1.0"?><!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><workbook>&e;</workbook>')
    const r = analisarArquivo({ bytes: xxe, nome: 'xxe.xlsx' })
    expect(r.aceito).toBe(false)
    expect(codigos(r)).toContain('ARQUIVO_CORROMPIDO')
    expect(JSON.stringify(r)).not.toContain('root:')
  })

  it('expansão de entidades (billion laughs) é recusada', () => {
    const bomba =
      '<?xml version="1.0"?><!DOCTYPE l [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]><workbook>&b;</workbook>'
    const r = analisarArquivo({ bytes: xlsxMinimo('', [], bomba), nome: 'risos.xlsx' })
    expect(r.aceito).toBe(false)
  })

  it('fórmula maliciosa é lida como texto e nunca avaliada', () => {
    const xlsx = xlsxMinimo('<row r="1"><c r="A1" t="str"><f>WEBSERVICE("http://exemplo.invalid")</f><v>x</v></c></row>')
    const r = analisarArquivo({ bytes: xlsx, nome: 'a.xlsx' })
    expect(r.aceito).toBe(true)
    expect(r.abas[0]?.formulas).toBe(1)
    expect(r.classificacao?.tipo).toBe('desconhecido')
  })
})

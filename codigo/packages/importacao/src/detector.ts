// Detecção de formato pelo CONTEÚDO (assinatura binária e partes internas), nunca só pela extensão.
import type { Alerta, Formato } from './tipos'
import { ErroZip, PacoteZip } from './seguranca/zip'

export const TAMANHO_MAXIMO_ARQUIVO = 20 * 1024 * 1024

export interface Deteccao {
  formato: Formato
  /** Pacote já validado (limites conferidos) quando o arquivo é ZIP. */
  pacote?: PacoteZip
  alertas: Alerta[]
  /** false = não seguir para extração. */
  aceito: boolean
}

const EXTENSOES: Record<string, Formato> = {
  xlsx: 'xlsx',
  xlsm: 'xlsm',
  xlsb: 'xlsb',
  xls: 'xls',
  numbers: 'numbers',
  csv: 'csv',
  txt: 'csv',
  pdf: 'pdf',
}

const MIMES: Record<string, Formato[]> = {
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'],
  'application/vnd.ms-excel.sheet.macroenabled.12': ['xlsm'],
  'application/vnd.ms-excel.sheet.binary.macroenabled.12': ['xlsb'],
  'application/vnd.ms-excel': ['xls', 'csv'],
  'application/vnd.apple.numbers': ['numbers'],
  'application/x-iwork-numbers-sffnumbers': ['numbers'],
  'text/csv': ['csv'],
  'text/plain': ['csv'],
  'application/pdf': ['pdf'],
}

function comeca(bytes: Uint8Array, assinatura: number[]): boolean {
  return assinatura.every((b, i) => bytes[i] === b)
}

function pareceTexto(bytes: Uint8Array): boolean {
  const amostra = bytes.subarray(0, 8192)
  if (amostra.length === 0) return false
  let controles = 0
  for (const b of amostra) {
    if (b === 0) return false
    if (b < 9 || (b > 13 && b < 32)) controles++
  }
  return controles / amostra.length < 0.01
}

function porConteudo(bytes: Uint8Array): { formato: Formato; pacote?: PacoteZip } {
  if (comeca(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return { formato: 'pdf' } // %PDF-
  if (comeca(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return { formato: 'xls' } // OLE2 (xls ou OOXML criptografado)
  if (comeca(bytes, [0x50, 0x4b, 0x03, 0x04]) || comeca(bytes, [0x50, 0x4b, 0x05, 0x06])) {
    const pacote = new PacoteZip(bytes)
    if (pacote.tem('xl/workbook.bin')) return { formato: 'xlsb', pacote }
    if (pacote.tem('xl/workbook.xml')) {
      return { formato: pacote.nomes().some((n) => /vbaProject\.bin$|activeX\//i.test(n)) ? 'xlsm' : 'xlsx', pacote }
    }
    if (pacote.nomes().some((n) => n.startsWith('Index/') || n === 'Index.zip')) return { formato: 'numbers', pacote }
    return { formato: 'desconhecido', pacote }
  }
  if (pareceTexto(bytes)) return { formato: 'csv' }
  return { formato: 'desconhecido' }
}

export function detectarFormato(bytes: Uint8Array, nomeArquivo: string, mimeDeclarado?: string): Deteccao {
  const alertas: Alerta[] = []
  if (bytes.byteLength === 0) {
    return { formato: 'desconhecido', aceito: false, alertas: [{ codigo: 'ARQUIVO_VAZIO', severidade: 'erro', mensagem: 'O arquivo está vazio.' }] }
  }
  if (bytes.byteLength > TAMANHO_MAXIMO_ARQUIVO) {
    return {
      formato: 'desconhecido',
      aceito: false,
      alertas: [{ codigo: 'ARQUIVO_GRANDE_DEMAIS', severidade: 'erro', mensagem: `O arquivo passa de ${TAMANHO_MAXIMO_ARQUIVO / 1024 / 1024} MB.` }],
    }
  }

  let detectado: { formato: Formato; pacote?: PacoteZip }
  try {
    detectado = porConteudo(bytes)
  } catch (e) {
    if (e instanceof ErroZip) {
      const codigo = e.codigo === 'CRIPTOGRAFADO' ? 'ARQUIVO_CRIPTOGRAFADO' : e.codigo === 'LIMITE' ? 'LIMITE_EXCEDIDO' : 'ARQUIVO_CORROMPIDO'
      return { formato: 'desconhecido', aceito: false, alertas: [{ codigo, severidade: 'erro', mensagem: `Arquivo recusado: ${e.message}.` }] }
    }
    throw e
  }
  const { formato, pacote } = detectado

  const extensao = nomeArquivo.toLowerCase().split('.').pop() ?? ''
  const porExtensao = EXTENSOES[extensao]
  if (porExtensao && porExtensao !== formato) {
    alertas.push({
      codigo: 'EXTENSAO_DIVERGENTE',
      severidade: 'aviso',
      mensagem: `A extensão ".${extensao}" não corresponde ao conteúdo (${formato}); vale o conteúdo.`,
    })
  }
  const mime = mimeDeclarado?.toLowerCase().split(';')[0]?.trim()
  if (mime && mime !== 'application/octet-stream' && MIMES[mime] && !MIMES[mime]?.includes(formato)) {
    alertas.push({ codigo: 'MIME_DIVERGENTE', severidade: 'aviso', mensagem: `O tipo declarado (${mime}) não corresponde ao conteúdo (${formato}).` })
  }

  switch (formato) {
    case 'xlsx':
    case 'csv':
      return { formato, pacote, alertas, aceito: true }
    case 'xlsm':
    case 'xlsb':
      alertas.push({
        codigo: 'CONTEUDO_ATIVO',
        severidade: 'erro',
        mensagem: 'Planilhas com macros ou binárias não são aceitas. Salve como .xlsx (Pasta de Trabalho do Excel) e envie de novo.',
      })
      return { formato, alertas, aceito: false }
    case 'xls':
      alertas.push({
        codigo: 'FORMATO_AINDA_NAO_SUPORTADO',
        severidade: 'erro',
        mensagem: 'Arquivo .xls antigo (ou .xlsx protegido por senha). Por enquanto, salve como .xlsx sem senha e envie de novo.',
      })
      return { formato, alertas, aceito: false }
    case 'numbers':
      alertas.push({
        codigo: 'FORMATO_AINDA_NAO_SUPORTADO',
        severidade: 'erro',
        mensagem: 'Arquivos do Numbers ainda não são lidos. No Numbers, use Arquivo › Exportar para › Excel e envie o .xlsx.',
      })
      return { formato, alertas, aceito: false }
    case 'pdf':
      alertas.push({
        codigo: 'FORMATO_AINDA_NAO_SUPORTADO',
        severidade: 'erro',
        mensagem: 'A leitura de PDF (notas fiscais) chega na próxima etapa da Central de Importação.',
      })
      return { formato, alertas, aceito: false }
    default:
      alertas.push({ codigo: 'FORMATO_NAO_SUPORTADO', severidade: 'erro', mensagem: 'Formato de arquivo não reconhecido.' })
      return { formato, alertas, aceito: false }
  }
}

// Monta ZIPs em memória para os testes de segurança (inclusive malformados de propósito).
import { deflateRawSync } from 'node:zlib'

export interface EntradaTeste {
  nome: string
  dados: Uint8Array | string
  comprimir?: boolean
  /** Sobrescreve o tamanho descompactado declarado (simula cabeçalho mentiroso). */
  tamanhoDeclarado?: number
  flags?: number
}

export function montarZip(entradas: EntradaTeste[]): Uint8Array {
  const locais: Buffer[] = []
  const centrais: Buffer[] = []
  let deslocamento = 0
  for (const e of entradas) {
    const bruto = typeof e.dados === 'string' ? Buffer.from(e.dados, 'utf-8') : Buffer.from(e.dados)
    const comprimido = e.comprimir === false ? bruto : deflateRawSync(bruto)
    const metodo = e.comprimir === false ? 0 : 8
    const nome = Buffer.from(e.nome, 'utf-8')
    const tamanho = e.tamanhoDeclarado ?? bruto.length

    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(e.flags ?? 0, 6)
    local.writeUInt16LE(metodo, 8)
    local.writeUInt32LE(comprimido.length, 18)
    local.writeUInt32LE(tamanho, 22)
    local.writeUInt16LE(nome.length, 26)
    locais.push(local, nome, comprimido)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(e.flags ?? 0, 8)
    central.writeUInt16LE(metodo, 10)
    central.writeUInt32LE(comprimido.length, 20)
    central.writeUInt32LE(tamanho, 24)
    central.writeUInt16LE(nome.length, 28)
    central.writeUInt32LE(deslocamento, 42)
    centrais.push(central, nome)
    deslocamento += 30 + nome.length + comprimido.length
  }
  const diretorio = Buffer.concat(centrais)
  const fim = Buffer.alloc(22)
  fim.writeUInt32LE(0x06054b50, 0)
  fim.writeUInt16LE(entradas.length, 8)
  fim.writeUInt16LE(entradas.length, 10)
  fim.writeUInt32LE(diretorio.length, 12)
  fim.writeUInt32LE(deslocamento, 16)
  return new Uint8Array(Buffer.concat([...locais, diretorio, fim]))
}

/** Pacote .xlsx mínimo e válido, com uma aba; `planilha` é o XML de <sheetData>. */
export function xlsxMinimo(sheetData: string, extras: EntradaTeste[] = [], workbookXml?: string): Uint8Array {
  return montarZip([
    {
      nome: '[Content_Types].xml',
      dados: '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    },
    {
      nome: 'xl/workbook.xml',
      dados:
        workbookXml ??
        '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Plan1" sheetId="1" r:id="rId1"/></sheets></workbook>',
    },
    {
      nome: 'xl/_rels/workbook.xml.rels',
      dados:
        '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    },
    {
      nome: 'xl/worksheets/sheet1.xml',
      dados: `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetData}</sheetData></worksheet>`,
    },
    ...extras,
  ])
}

// Leitor mínimo de ZIP, em memória, para pacotes OOXML enviados por terceiros.
// Nada é gravado em disco (sem zip slip). Limites conferidos no diretório central ANTES de descompactar,
// e o tamanho declarado é imposto na descompressão (um cabeçalho mentiroso não estoura a memória).
import { inflateRawSync } from 'node:zlib'

export const LIMITES_ZIP = {
  maxEntradas: 2_000,
  maxTotalDescompactado: 200 * 1024 * 1024,
  maxEntradaDescompactada: 100 * 1024 * 1024,
  maxTaxaCompressao: 200,
} as const

export class ErroZip extends Error {
  constructor(
    readonly codigo: 'CORROMPIDO' | 'CRIPTOGRAFADO' | 'LIMITE' | 'NAO_SUPORTADO',
    mensagem: string,
  ) {
    super(mensagem)
    this.name = 'ErroZip'
  }
}

interface Entrada {
  nome: string
  metodo: number
  tamanhoCompactado: number
  tamanhoDescompactado: number
  deslocamentoLocal: number
}

const ASSINATURA_FIM = 0x06054b50
const ASSINATURA_CENTRAL = 0x02014b50
const ASSINATURA_LOCAL = 0x04034b50

export class PacoteZip {
  private readonly entradas = new Map<string, Entrada>()

  constructor(private readonly bytes: Uint8Array) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const fim = localizarFim(dv)
    const total = dv.getUint16(fim + 10, true)
    const tamanhoCentral = dv.getUint32(fim + 12, true)
    const inicioCentral = dv.getUint32(fim + 16, true)
    if (total === 0xffff || inicioCentral === 0xffffffff || tamanhoCentral === 0xffffffff) {
      throw new ErroZip('NAO_SUPORTADO', 'ZIP64 não é aceito')
    }
    if (total > LIMITES_ZIP.maxEntradas) throw new ErroZip('LIMITE', `mais de ${LIMITES_ZIP.maxEntradas} arquivos internos`)
    if (inicioCentral + tamanhoCentral > bytes.byteLength) throw new ErroZip('CORROMPIDO', 'diretório central fora do arquivo')

    let p = inicioCentral
    let soma = 0
    const decodificador = new TextDecoder('utf-8')
    for (let i = 0; i < total; i++) {
      if (p + 46 > bytes.byteLength || dv.getUint32(p, true) !== ASSINATURA_CENTRAL) {
        throw new ErroZip('CORROMPIDO', 'diretório central inválido')
      }
      const flags = dv.getUint16(p + 8, true)
      const metodo = dv.getUint16(p + 10, true)
      const tamanhoCompactado = dv.getUint32(p + 20, true)
      const tamanhoDescompactado = dv.getUint32(p + 24, true)
      const tamNome = dv.getUint16(p + 28, true)
      const tamExtra = dv.getUint16(p + 30, true)
      const tamComentario = dv.getUint16(p + 32, true)
      const deslocamentoLocal = dv.getUint32(p + 42, true)
      const nome = decodificador.decode(bytes.subarray(p + 46, p + 46 + tamNome))
      p += 46 + tamNome + tamExtra + tamComentario

      if (flags & 0x1) throw new ErroZip('CRIPTOGRAFADO', 'arquivo protegido por senha')
      if (metodo !== 0 && metodo !== 8) throw new ErroZip('NAO_SUPORTADO', `método de compressão ${metodo}`)
      if (nome.startsWith('/') || nome.includes('\\') || nome.split('/').includes('..')) {
        throw new ErroZip('CORROMPIDO', 'caminho interno inválido')
      }
      if (tamanhoDescompactado > LIMITES_ZIP.maxEntradaDescompactada) {
        throw new ErroZip('LIMITE', `parte interna grande demais (${nome})`)
      }
      if (tamanhoCompactado > 0 && tamanhoDescompactado / tamanhoCompactado > LIMITES_ZIP.maxTaxaCompressao) {
        throw new ErroZip('LIMITE', `taxa de compressão suspeita (${nome})`)
      }
      soma += tamanhoDescompactado
      if (soma > LIMITES_ZIP.maxTotalDescompactado) throw new ErroZip('LIMITE', 'conteúdo descompactado grande demais')
      if (this.entradas.has(nome)) throw new ErroZip('CORROMPIDO', `parte interna duplicada (${nome})`)
      this.entradas.set(nome, { nome, metodo, tamanhoCompactado, tamanhoDescompactado, deslocamentoLocal })
    }
  }

  nomes(): string[] {
    return [...this.entradas.keys()]
  }

  tem(nome: string): boolean {
    return this.entradas.has(nome)
  }

  ler(nome: string): Uint8Array {
    const e = this.entradas.get(nome)
    if (!e) throw new ErroZip('CORROMPIDO', `parte interna ausente (${nome})`)
    const dv = new DataView(this.bytes.buffer, this.bytes.byteOffset, this.bytes.byteLength)
    const p = e.deslocamentoLocal
    if (p + 30 > this.bytes.byteLength || dv.getUint32(p, true) !== ASSINATURA_LOCAL) {
      throw new ErroZip('CORROMPIDO', `cabeçalho local inválido (${nome})`)
    }
    const inicio = p + 30 + dv.getUint16(p + 26, true) + dv.getUint16(p + 28, true)
    const fim = inicio + e.tamanhoCompactado
    if (fim > this.bytes.byteLength) throw new ErroZip('CORROMPIDO', `dados fora do arquivo (${nome})`)
    const dados = this.bytes.subarray(inicio, fim)
    let saida: Uint8Array
    if (e.metodo === 0) {
      saida = dados
    } else {
      try {
        saida = inflateRawSync(dados, { maxOutputLength: Math.max(e.tamanhoDescompactado, 1) })
      } catch {
        throw new ErroZip('CORROMPIDO', `falha ao descompactar (${nome})`)
      }
    }
    if (saida.byteLength !== e.tamanhoDescompactado) {
      throw new ErroZip('CORROMPIDO', `tamanho interno não confere (${nome})`)
    }
    return saida
  }

  lerTexto(nome: string): string {
    return new TextDecoder('utf-8').decode(this.ler(nome))
  }
}

function localizarFim(dv: DataView): number {
  if (dv.byteLength < 22) throw new ErroZip('CORROMPIDO', 'arquivo ZIP truncado')
  const minimo = Math.max(0, dv.byteLength - 22 - 0xffff)
  for (let p = dv.byteLength - 22; p >= minimo; p--) {
    if (dv.getUint32(p, true) === ASSINATURA_FIM) return p
  }
  throw new ErroZip('CORROMPIDO', 'fim do diretório ZIP não encontrado')
}

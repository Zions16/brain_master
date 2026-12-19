// XML seguro para partes OOXML: DOCTYPE recusado (sem entidades externas nem expansão de entidades),
// árvore leve com nomes locais (prefixos de namespace descartados) e limite de elementos.
import { SaxesParser } from 'saxes'

export interface Elemento {
  nome: string
  atributos: Record<string, string>
  filhos: Elemento[]
  texto: string
}

export const LIMITE_ELEMENTOS = 2_000_000

export class ErroXml extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'ErroXml'
  }
}

function nomeLocal(nome: string): string {
  const i = nome.indexOf(':')
  return i === -1 ? nome : nome.slice(i + 1)
}

export function lerXml(texto: string): Elemento {
  const parser = new SaxesParser({ position: false })
  const raiz: Elemento = { nome: '#documento', atributos: {}, filhos: [], texto: '' }
  const pilha: Elemento[] = [raiz]
  let contagem = 0
  let erro: Error | null = null

  parser.on('doctype', () => {
    erro = new ErroXml('DOCTYPE não é permitido')
  })
  parser.on('error', (e) => {
    erro = erro ?? new ErroXml(`XML inválido: ${e.message}`)
  })
  parser.on('opentag', (tag) => {
    if (++contagem > LIMITE_ELEMENTOS) {
      erro = erro ?? new ErroXml('XML com elementos demais')
      return
    }
    const atributos: Record<string, string> = {}
    for (const [k, v] of Object.entries(tag.attributes)) atributos[nomeLocal(k)] = String(v)
    const el: Elemento = { nome: nomeLocal(tag.name), atributos, filhos: [], texto: '' }
    pilha[pilha.length - 1]?.filhos.push(el)
    pilha.push(el)
  })
  parser.on('text', (t) => {
    const atual = pilha[pilha.length - 1]
    if (atual && atual !== raiz) atual.texto += t
  })
  parser.on('cdata', (t) => {
    const atual = pilha[pilha.length - 1]
    if (atual && atual !== raiz) atual.texto += t
  })
  parser.on('closetag', () => {
    pilha.pop()
  })

  try {
    parser.write(texto).close()
  } catch (e) {
    erro = erro ?? new ErroXml(`XML inválido: ${(e as Error).message}`)
  }
  if (erro) throw erro
  const documento = raiz.filhos[0]
  if (!documento) throw new ErroXml('XML vazio')
  return documento
}

export function filho(el: Elemento | undefined, nome: string): Elemento | undefined {
  return el?.filhos.find((f) => f.nome === nome)
}

export function filhos(el: Elemento | undefined, nome: string): Elemento[] {
  return el ? el.filhos.filter((f) => f.nome === nome) : []
}

/** Texto de todos os descendentes <t> (strings ricas do Excel), ignorando fonética (<rPh>). */
export function textoRico(el: Elemento): string {
  if (el.nome === 't') return el.texto
  if (el.nome === 'rPh' || el.nome === 'phoneticPr') return ''
  return el.filhos.map(textoRico).join('')
}

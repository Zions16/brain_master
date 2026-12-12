// CSV → DocumentoExtraido (uma aba). Nada é avaliado: "=..." continua texto.
import type { Aba, Celula, DocumentoExtraido, ValorCelula } from '../tipos'
import { ref } from '../referencias'
import { LIMITE_CELULAS_POR_ABA } from './xlsx'

function decodificar(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '')
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

function detectarSeparador(texto: string): string {
  const primeira = texto.split(/\r?\n/, 1)[0] ?? ''
  let melhor = ','
  let maior = -1
  for (const sep of [';', ',', '\t']) {
    let n = 0
    let aspas = false
    for (const ch of primeira) {
      if (ch === '"') aspas = !aspas
      else if (ch === sep && !aspas) n++
    }
    if (n > maior) {
      maior = n
      melhor = sep
    }
  }
  return melhor
}

function linhas(texto: string, sep: string): string[][] {
  const resultado: string[][] = []
  let linha: string[] = []
  let campo = ''
  let aspas = false
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i]
    if (aspas) {
      if (ch === '"' && texto[i + 1] === '"') {
        campo += '"'
        i++
      } else if (ch === '"') aspas = false
      else campo += ch
    } else if (ch === '"' && campo === '') aspas = true
    else if (ch === sep) {
      linha.push(campo)
      campo = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && texto[i + 1] === '\n') i++
      linha.push(campo)
      resultado.push(linha)
      linha = []
      campo = ''
    } else campo += ch
  }
  if (campo !== '' || linha.length > 0) {
    linha.push(campo)
    resultado.push(linha)
  }
  return resultado
}

/** Número em texto. Com ";" como separador, vale o padrão brasileiro (1.234,56); senão, 1,234.56. */
export function interpretarNumero(texto: string, padraoBrasileiro: boolean): number | null {
  let t = texto.trim().replace(/^R\$\s*/i, '').replace(/\s/g, '')
  const negativo = /^\(.*\)$/.test(t)
  if (negativo) t = t.slice(1, -1)
  const percentual = t.endsWith('%')
  if (percentual) t = t.slice(0, -1)
  const valido = padraoBrasileiro ? /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/ : /^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/
  if (!valido.test(t)) return null
  const normal = padraoBrasileiro ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')
  const n = Number(normal) * (negativo ? -1 : 1)
  if (!Number.isFinite(n)) return null
  return percentual ? n / 100 : n
}

export function lerCsv(bytes: Uint8Array, nomeAba = 'CSV'): DocumentoExtraido {
  const texto = decodificar(bytes)
  const sep = detectarSeparador(texto)
  const padraoBrasileiro = sep === ';'
  const celulas = new Map<string, Celula>()
  const alertas: DocumentoExtraido['alertas'] = []
  let maxLinha = 0
  let maxColuna = 0
  linhas(texto, sep).forEach((campos, i) => {
    campos.forEach((bruto, j) => {
      const valorTexto = bruto.trim()
      if (valorTexto === '') return
      if (celulas.size >= LIMITE_CELULAS_POR_ABA) return
      const n = interpretarNumero(valorTexto, padraoBrasileiro)
      const valor: ValorCelula = n ?? valorTexto
      const r = ref(i + 1, j + 1)
      celulas.set(r, { ref: r, linha: i + 1, coluna: j + 1, valor, ...(valorTexto.endsWith('%') && n !== null ? { ehPercentual: true } : {}) })
      maxLinha = Math.max(maxLinha, i + 1)
      maxColuna = Math.max(maxColuna, j + 1)
    })
  })
  if (celulas.size >= LIMITE_CELULAS_POR_ABA) {
    alertas.push({ codigo: 'LIMITE_EXCEDIDO', severidade: 'erro', mensagem: `O CSV passa de ${LIMITE_CELULAS_POR_ABA} células; o restante não foi lido.` })
  }
  const aba: Aba = {
    nome: nomeAba,
    indice: 0,
    oculta: false,
    celulas,
    mesclas: [],
    validacoes: [],
    temDesenhos: false,
    temComentarios: false,
    maxLinha,
    maxColuna,
  }
  return { formato: 'csv', abas: [aba], alertas }
}

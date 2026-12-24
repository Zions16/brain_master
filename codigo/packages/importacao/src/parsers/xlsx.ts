// Leitor de .xlsx próprio (sem ExcelJS: dependências com alertas de segurança; ver ADR-011).
// Lê valores, fórmulas (com tradução das compartilhadas), valor em cache, formato numérico, mesclas,
// comentários, validações em lista e presença de desenhos. Nunca executa nada do arquivo.
import type { Aba, Alerta, Celula, DocumentoExtraido, Mescla, ValidacaoLista, ValorCelula } from '../tipos'
import { PacoteZip } from '../seguranca/zip'
import { filho, filhos, lerXml, textoRico, type Elemento } from '../xml'
import { decomporIntervalo, decomporRef, traduzirFormula } from '../referencias'

export const LIMITE_CELULAS_POR_ABA = 50_000

// Formatos numéricos internos do Excel que são data/hora.
const FORMATOS_DATA_INTERNOS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47])
const FORMATOS_PERCENTUAIS_INTERNOS = new Set([9, 10])

function caminhoAlvo(base: string, alvo: string): string {
  if (alvo.startsWith('/')) return alvo.slice(1)
  const partes = base.split('/').slice(0, -1)
  for (const p of alvo.split('/')) {
    if (p === '..') partes.pop()
    else if (p !== '.') partes.push(p)
  }
  return partes.join('/')
}

function relacoes(pacote: PacoteZip, parte: string): Map<string, { tipo: string; alvo: string }> {
  const nomeRels = `${parte.split('/').slice(0, -1).join('/')}/_rels/${parte.split('/').pop()}.rels`
  const mapa = new Map<string, { tipo: string; alvo: string }>()
  if (!pacote.tem(nomeRels)) return mapa
  for (const r of filhos(lerXml(pacote.lerTexto(nomeRels)), 'Relationship')) {
    if (r.atributos.TargetMode === 'External') continue
    const tipo = (r.atributos.Type ?? '').split('/').pop() ?? ''
    mapa.set(r.atributos.Id ?? '', { tipo, alvo: caminhoAlvo(parte, r.atributos.Target ?? '') })
  }
  return mapa
}

function ehFormatoData(codigo: string): boolean {
  // Remove literais entre aspas, escapes e seções entre colchetes ([$R$-416], [Red], [h] fica fora)
  const limpo = codigo
    .replace(/"[^"]*"/g, '')
    .replace(/\\./g, '')
    .replace(/\[(?!h\]|m\]|s\])[^\]]*\]/gi, '')
  return /[dmyhs]/i.test(limpo) && !/[#0?]/.test(limpo.replace(/\.0+/g, ''))
}

interface Estilos {
  formatoPorEstilo: string[]
  dataPorEstilo: boolean[]
  percentualPorEstilo: boolean[]
}

function lerEstilos(pacote: PacoteZip, caminho: string | undefined): Estilos {
  const vazio: Estilos = { formatoPorEstilo: [], dataPorEstilo: [], percentualPorEstilo: [] }
  if (!caminho || !pacote.tem(caminho)) return vazio
  const raiz = lerXml(pacote.lerTexto(caminho))
  const personalizados = new Map<number, string>()
  for (const f of filhos(filho(raiz, 'numFmts'), 'numFmt')) {
    personalizados.set(Number(f.atributos.numFmtId), f.atributos.formatCode ?? '')
  }
  for (const xf of filhos(filho(raiz, 'cellXfs'), 'xf')) {
    const id = Number(xf.atributos.numFmtId ?? 0)
    const codigo = personalizados.get(id)
    vazio.formatoPorEstilo.push(codigo ?? (id === 0 ? 'General' : `interno:${id}`))
    vazio.dataPorEstilo.push(codigo ? ehFormatoData(codigo) : FORMATOS_DATA_INTERNOS.has(id))
    vazio.percentualPorEstilo.push(codigo ? /%/.test(codigo.replace(/"[^"]*"/g, '')) : FORMATOS_PERCENTUAIS_INTERNOS.has(id))
  }
  return vazio
}

function serialParaData(serial: number, sistema1904: boolean): Date {
  // 1900: dia 1 = 1900-01-01, com o 29/02/1900 fictício do Lotus (serial 60).
  const base = sistema1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)
  const ajuste = !sistema1904 && serial < 60 ? 1 : 0
  return new Date(base + Math.round((serial + ajuste) * 86_400_000))
}

function lerComentarios(pacote: PacoteZip, caminho: string): Map<string, string> {
  const mapa = new Map<string, string>()
  const raiz = lerXml(pacote.lerTexto(caminho))
  for (const c of filhos(filho(raiz, 'commentList'), 'comment')) {
    const texto = filho(c, 'text')
    if (c.atributos.ref && texto) mapa.set(c.atributos.ref.toUpperCase(), textoRico(texto).trim())
  }
  return mapa
}

interface ContextoAba {
  pacote: PacoteZip
  compartilhadas: string[]
  estilos: Estilos
  sistema1904: boolean
  alertas: Alerta[]
}

function lerAba(ctx: ContextoAba, nome: string, indice: number, oculta: boolean, caminho: string): Aba {
  const raiz = lerXml(ctx.pacote.lerTexto(caminho))
  const rels = relacoes(ctx.pacote, caminho)
  const celulas = new Map<string, Celula>()
  const mestresCompartilhados = new Map<string, { formula: string; linha: number; coluna: number }>()
  let maxLinha = 0
  let maxColuna = 0

  for (const linhaEl of filhos(filho(raiz, 'sheetData'), 'row')) {
    for (const c of filhos(linhaEl, 'c')) {
      const r = (c.atributos.r ?? '').toUpperCase()
      if (!r) continue
      const { linha, coluna } = decomporRef(r)
      const estilo = Number(c.atributos.s ?? 0)
      const tipo = c.atributos.t ?? 'n'
      const fEl = filho(c, 'f')
      const vEl = filho(c, 'v')
      let formula: string | undefined
      if (fEl) {
        if (fEl.atributos.t === 'shared' && fEl.atributos.si !== undefined) {
          const si = fEl.atributos.si
          if (fEl.texto.trim()) {
            mestresCompartilhados.set(si, { formula: fEl.texto.trim(), linha, coluna })
            formula = fEl.texto.trim()
          } else {
            const mestre = mestresCompartilhados.get(si)
            formula = mestre ? traduzirFormula(mestre.formula, linha - mestre.linha, coluna - mestre.coluna) : undefined
          }
        } else if (fEl.texto.trim()) {
          formula = fEl.texto.trim()
        }
      }

      let valor: ValorCelula = null
      let erro: string | undefined
      const bruto = vEl?.texto
      if (tipo === 's' && bruto !== undefined) valor = ctx.compartilhadas[Number(bruto)] ?? null
      else if (tipo === 'inlineStr') valor = (() => { const is = filho(c, 'is'); return is ? textoRico(is) : null })()
      else if (tipo === 'str') valor = bruto ?? null
      else if (tipo === 'b') valor = bruto === undefined ? null : bruto === '1'
      else if (tipo === 'e') erro = bruto
      else if (bruto !== undefined && bruto !== '') {
        const n = Number(bruto)
        valor = Number.isFinite(n) ? (ctx.estilos.dataPorEstilo[estilo] ? serialParaData(n, ctx.sistema1904) : n) : null
      }

      if (valor === null && formula === undefined && erro === undefined) continue
      if (celulas.size >= LIMITE_CELULAS_POR_ABA) {
        ctx.alertas.push({
          codigo: 'LIMITE_EXCEDIDO',
          severidade: 'erro',
          mensagem: `A aba "${nome}" tem mais de ${LIMITE_CELULAS_POR_ABA} células preenchidas; o restante não foi lido.`,
          origem: [{ aba: nome }],
        })
        break
      }
      const celula: Celula = { ref: r, linha, coluna, valor }
      if (formula !== undefined) celula.formula = formula
      if (erro !== undefined) celula.erro = erro
      const formato = ctx.estilos.formatoPorEstilo[estilo]
      if (formato && formato !== 'General') celula.formatoNumero = formato
      if (ctx.estilos.percentualPorEstilo[estilo]) celula.ehPercentual = true
      celulas.set(r, celula)
      maxLinha = Math.max(maxLinha, linha)
      maxColuna = Math.max(maxColuna, coluna)
    }
  }

  const mesclas: Mescla[] = filhos(filho(raiz, 'mergeCells'), 'mergeCell')
    .map((m) => m.atributos.ref ?? '')
    .filter(Boolean)
    .map((ref) => ({ ref, ...decomporIntervalo(ref) }))

  const validacoes: ValidacaoLista[] = []
  for (const dv of filhos(filho(raiz, 'dataValidations'), 'dataValidation')) {
    if (dv.atributos.type !== 'list') continue
    const f1 = filho(dv, 'formula1')?.texto.trim() ?? ''
    if (!f1.startsWith('"')) continue // lista em intervalo de células: fora do escopo
    validacoes.push({ intervalo: dv.atributos.sqref ?? '', opcoes: f1.slice(1, -1).split(',').map((s) => s.trim()) })
  }

  let temComentarios = false
  for (const { tipo, alvo } of rels.values()) {
    if (tipo === 'comments' && ctx.pacote.tem(alvo)) {
      temComentarios = true
      for (const [r, texto] of lerComentarios(ctx.pacote, alvo)) {
        const cel = celulas.get(r)
        if (cel) cel.comentario = texto
        else {
          const { linha, coluna } = decomporRef(r)
          celulas.set(r, { ref: r, linha, coluna, valor: null, comentario: texto })
        }
      }
    }
  }
  const temDesenhos = filho(raiz, 'drawing') !== undefined || [...rels.values()].some((r) => r.tipo === 'drawing')

  return {
    nome,
    indice,
    oculta,
    dimensao: filho(raiz, 'dimension')?.atributos.ref,
    celulas,
    mesclas,
    validacoes,
    temDesenhos,
    temComentarios,
    maxLinha,
    maxColuna,
  }
}

export function lerXlsx(pacote: PacoteZip): DocumentoExtraido {
  const alertas: Alerta[] = []
  const caminhoWorkbook = 'xl/workbook.xml'
  const workbook = lerXml(pacote.lerTexto(caminhoWorkbook))
  const rels = relacoes(pacote, caminhoWorkbook)
  const sistema1904 = filho(workbook, 'workbookPr')?.atributos.date1904 === '1'

  let caminhoCompartilhadas: string | undefined
  let caminhoEstilos: string | undefined
  for (const r of rels.values()) {
    if (r.tipo === 'sharedStrings') caminhoCompartilhadas = r.alvo
    if (r.tipo === 'styles') caminhoEstilos = r.alvo
  }
  const compartilhadas: string[] =
    caminhoCompartilhadas && pacote.tem(caminhoCompartilhadas)
      ? filhos(lerXml(pacote.lerTexto(caminhoCompartilhadas)), 'si').map((si: Elemento) => textoRico(si))
      : []

  const ctx: ContextoAba = { pacote, compartilhadas, estilos: lerEstilos(pacote, caminhoEstilos), sistema1904, alertas }
  const abas: Aba[] = []
  filhos(filho(workbook, 'sheets'), 'sheet').forEach((s, i) => {
    const rel = rels.get(s.atributos.id ?? '')
    if (!rel || rel.tipo !== 'worksheet' || !pacote.tem(rel.alvo)) return // gráficos e macros de folha ficam fora
    abas.push(lerAba(ctx, s.atributos.name ?? `Aba ${i + 1}`, i, (s.atributos.state ?? 'visible') !== 'visible', rel.alvo))
  })
  return { formato: 'xlsx', abas, alertas }
}

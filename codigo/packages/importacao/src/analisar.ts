// Ponto de entrada da Central de Importação (etapas 1–5 do fluxo, sem gravação).
// arquivo → detecção → extração → classificação → extração do boletim → validação → registros sugeridos.
import { createHash } from 'node:crypto'
import type { Alerta, Formato, Severidade } from './tipos'
import { detectarFormato } from './detector'
import { lerXlsx } from './parsers/xlsx'
import { lerCsv } from './parsers/csv'
import { classificar, type Classificacao } from './classificador'
import { extrairBoletim, type BoletimExtraido } from './boletim/extrair'
import { validarBoletim, type ResultadoValidacao } from './boletim/validar'
import { mapearBoletim, type RegistroSugerido } from './boletim/mapear'
import { ErroZip } from './seguranca/zip'
import { ErroXml } from './xml'

export interface EntradaAnalise {
  bytes: Uint8Array
  nome: string
  mime?: string
}

export interface ResumoAba {
  nome: string
  oculta: boolean
  dimensao?: string
  celulas: number
  formulas: number
  mesclas: number
  comentarios: number
  temDesenhos: boolean
}

export interface ResultadoAnalise {
  arquivo: { nome: string; tamanho: number; sha256: string; formato: Formato }
  aceito: boolean
  abas: ResumoAba[]
  classificacao: Classificacao | null
  boletim: BoletimExtraido | null
  validacao: ResultadoValidacao | null
  registros: RegistroSugerido[]
  alertas: Alerta[]
  resumo: {
    locais: number
    itens: number
    registros: number
    alertas: Record<Severidade, number>
    /** false enquanto houver alerta de severidade "erro" sem resolução do usuário. */
    prontoParaAprovar: boolean
  }
}

function contarSeveridades(alertas: Alerta[]): Record<Severidade, number> {
  const c: Record<Severidade, number> = { info: 0, aviso: 0, erro: 0 }
  for (const a of alertas) c[a.severidade]++
  return c
}

export function analisarArquivo(entrada: EntradaAnalise): ResultadoAnalise {
  const sha256 = createHash('sha256').update(entrada.bytes).digest('hex')
  const deteccao = detectarFormato(entrada.bytes, entrada.nome, entrada.mime)
  const alertas: Alerta[] = [...deteccao.alertas]
  const base: ResultadoAnalise = {
    arquivo: { nome: entrada.nome, tamanho: entrada.bytes.byteLength, sha256, formato: deteccao.formato },
    aceito: false,
    abas: [],
    classificacao: null,
    boletim: null,
    validacao: null,
    registros: [],
    alertas,
    resumo: { locais: 0, itens: 0, registros: 0, alertas: contarSeveridades(alertas), prontoParaAprovar: false },
  }
  if (!deteccao.aceito) return base

  let documento
  try {
    documento = deteccao.formato === 'xlsx' && deteccao.pacote ? lerXlsx(deteccao.pacote) : lerCsv(entrada.bytes)
  } catch (e) {
    if (e instanceof ErroZip || e instanceof ErroXml) {
      alertas.push({ codigo: 'ARQUIVO_CORROMPIDO', severidade: 'erro', mensagem: `Não foi possível ler o arquivo: ${e.message}.` })
      base.resumo.alertas = contarSeveridades(alertas)
      return base
    }
    throw e
  }
  alertas.push(...documento.alertas)
  base.aceito = true
  base.abas = documento.abas.map((a) => {
    let formulas = 0
    let comentarios = 0
    for (const c of a.celulas.values()) {
      if (c.formula !== undefined) formulas++
      if (c.comentario) comentarios++
    }
    return {
      nome: a.nome,
      oculta: a.oculta,
      ...(a.dimensao ? { dimensao: a.dimensao } : {}),
      celulas: a.celulas.size,
      formulas,
      mesclas: a.mesclas.length,
      comentarios,
      temDesenhos: a.temDesenhos,
    }
  })

  const classificacao = classificar(documento)
  base.classificacao = classificacao
  if (classificacao.tipo !== 'boletim_medicao') {
    alertas.push({
      codigo: 'DOCUMENTO_NAO_RECONHECIDO',
      severidade: 'erro',
      mensagem: 'Não reconheci este documento como um boletim de medição. Outros tipos de planilha chegam nas próximas etapas; por enquanto, escolha o tipo e o mapeamento manualmente.',
    })
    base.resumo.alertas = contarSeveridades(alertas)
    return base
  }

  const aba = documento.abas.find((a) => a.nome === classificacao.aba)
  if (!aba) return base
  const boletim = extrairBoletim(aba)
  const validacao = validarBoletim(boletim, entrada.nome)
  const registros = mapearBoletim(boletim, validacao, entrada.nome)
  alertas.push(...boletim.alertas, ...validacao.alertas)

  const severidades = contarSeveridades(alertas)
  return {
    ...base,
    boletim,
    validacao,
    registros,
    alertas,
    resumo: {
      locais: boletim.locais.length,
      itens: boletim.itens.length,
      registros: registros.length,
      alertas: severidades,
      prontoParaAprovar: severidades.erro === 0,
    },
  }
}

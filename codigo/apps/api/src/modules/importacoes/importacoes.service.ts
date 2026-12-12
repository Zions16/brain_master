// Central de Importação — etapa de ANÁLISE e REVISÃO (ADR-011).
//
// Separação das camadas:
//   extração/interpretação/validação → @brain-master/importacao (puro, sem banco)
//   persistência da análise          → bm_registrar_importacao (arquivo + importação, atômico)
//   gravação no núcleo contratual    → NÃO existe aqui: só depois de revisão e aprovação
//                                      humana (próxima etapa), pelos serviços de domínio.
//
// O conteúdo do arquivo nunca vai para logs nem para mensagens de erro.
import { analisarArquivo, VERSAO_ANALISADOR, type ResultadoAnalise } from '@brain-master/importacao'
import type { ImportacaoDetalhe, ImportacaoResumo } from '@brain-master/contracts'
import type { DescartarImportacaoInput, EnviarImportacaoInput } from '@brain-master/validators'
import type { UsuarioSession } from '@brain-master/shared/tipos'
import { supabase } from '../../lib/supabase'
import { AppError, erros } from '../../lib/app-error'
import { ehUuid } from '../../lib/acesso'

const COLUNAS =
  'id, status, tipo_documento, pronto_para_aprovar, criado_por, criado_em, decidido_por, decidido_em, motivo_descarte, ' +
  'resumo:analise->resumo, arquivo(id, nome_original, formato, tamanho, sha256)'

interface LinhaImportacao {
  id: string
  status: ImportacaoResumo['status']
  tipo_documento: ImportacaoResumo['tipo_documento']
  pronto_para_aprovar: boolean
  criado_por: string
  criado_em: string
  decidido_por: string | null
  decidido_em: string | null
  motivo_descarte: string | null
  resumo: ImportacaoResumo['resumo']
  arquivo: { id: string; nome_original: string; formato: string; tamanho: number; sha256: string }
  analise?: unknown
}

function paraResumo(l: LinhaImportacao): ImportacaoResumo {
  return {
    id: l.id,
    status: l.status,
    tipo_documento: l.tipo_documento,
    pronto_para_aprovar: l.pronto_para_aprovar,
    arquivo: { id: l.arquivo.id, nome: l.arquivo.nome_original, formato: l.arquivo.formato, tamanho: l.arquivo.tamanho, sha256: l.arquivo.sha256 },
    resumo: l.resumo,
    criado_por: l.criado_por,
    criado_em: l.criado_em,
    decidido_por: l.decidido_por,
    decidido_em: l.decidido_em,
    motivo_descarte: l.motivo_descarte,
  }
}

function recusado(r: ResultadoAnalise): AppError {
  const motivos = r.alertas.filter((a) => a.severidade === 'erro').map((a) => a.mensagem)
  return new AppError(422, 'ARQUIVO_RECUSADO', motivos.join(' ') || 'Arquivo não reconhecido como documento importável.')
}

/** Analisa o arquivo e guarda o resultado EM REVISÃO. Não grava nada no núcleo contratual. */
export async function enviar(usuario: UsuarioSession, dados: EnviarImportacaoInput): Promise<ImportacaoDetalhe> {
  const bytes = new Uint8Array(Buffer.from(dados.conteudo_base64, 'base64'))
  const analise = analisarArquivo({ bytes, nome: dados.nome, mime: dados.mime })
  if (!analise.aceito || analise.classificacao?.tipo !== 'boletim_medicao') throw recusado(analise)

  const existente = await buscarPorHash(usuario.empresa_id, analise.arquivo.sha256)
  if (existente) throw new AppError(409, 'ARQUIVO_JA_ENVIADO', `Este arquivo já foi enviado (importação ${existente}).`)

  const { data: id, error } = await supabase.rpc('bm_registrar_importacao', {
    p_empresa_id: usuario.empresa_id,
    p_usuario_id: usuario.id,
    p_nome: dados.nome,
    p_formato: analise.arquivo.formato,
    p_tamanho: analise.arquivo.tamanho,
    p_sha256: analise.arquivo.sha256,
    p_tipo_documento: 'boletim_medicao',
    p_analise: JSON.parse(JSON.stringify(analise)) as unknown,
    p_versao_analisador: VERSAO_ANALISADOR,
    p_pronto_para_aprovar: analise.resumo.prontoParaAprovar,
  })
  if (error?.code === '23505') throw new AppError(409, 'ARQUIVO_JA_ENVIADO', 'Este arquivo já foi enviado.')
  if (error || typeof id !== 'string') throw new AppError(500, 'ERRO_INTERNO', 'Erro ao registrar a importação')
  return obter(usuario.empresa_id, id)
}

async function buscarPorHash(empresaId: string, sha256: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('importacao')
    .select('id, arquivo!inner(sha256)')
    .eq('empresa_id', empresaId)
    .eq('arquivo.sha256', sha256)
    .maybeSingle()
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao verificar duplicidade')
  return (data as { id: string } | null)?.id ?? null
}

export async function listar(empresaId: string): Promise<ImportacaoResumo[]> {
  const { data, error } = await supabase
    .from('importacao')
    .select(COLUNAS)
    .eq('empresa_id', empresaId)
    .order('criado_em', { ascending: false })
    .limit(200)
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao listar importações')
  return ((data ?? []) as unknown as LinhaImportacao[]).map(paraResumo)
}

/** Detalhe para a revisão. Importação de outra empresa responde 404 (não revela que existe). */
export async function obter(empresaId: string, id: unknown): Promise<ImportacaoDetalhe> {
  if (!ehUuid(id)) throw erros.naoEncontrado('Importação não encontrada')
  const { data, error } = await supabase
    .from('importacao')
    .select(`${COLUNAS}, analise`)
    .eq('empresa_id', empresaId)
    .eq('id', id)
    .maybeSingle()
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao carregar a importação')
  if (!data) throw erros.naoEncontrado('Importação não encontrada')
  const linha = data as unknown as LinhaImportacao
  return { ...paraResumo(linha), analise: linha.analise }
}

export async function descartar(usuario: UsuarioSession, id: unknown, dados: DescartarImportacaoInput): Promise<ImportacaoDetalhe> {
  const atual = await obter(usuario.empresa_id, id)
  if (atual.status !== 'em_revisao') {
    throw new AppError(409, 'IMPORTACAO_JA_DECIDIDA', 'Esta importação já foi decidida e não muda mais.')
  }
  const { data, error } = await supabase
    .from('importacao')
    .update({ status: 'descartada', decidido_por: usuario.id, decidido_em: new Date().toISOString(), motivo_descarte: dados.motivo })
    .eq('empresa_id', usuario.empresa_id)
    .eq('id', atual.id)
    .eq('status', 'em_revisao')
    .select('id')
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao descartar a importação')
  if (!data?.length) throw new AppError(409, 'IMPORTACAO_JA_DECIDIDA', 'Esta importação já foi decidida e não muda mais.')
  return obter(usuario.empresa_id, atual.id)
}

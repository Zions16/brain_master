import * as React from 'react'
import { View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { Feather } from '@expo/vector-icons'
import { brl, dataCurta, dataHora, podeCancelar, podeCorrigir, qtd, UNIDADE_LABEL } from '@brain-master/demo'
import { useMedicao, useRepoMutation } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { pode } from '@/lib/perfis'
import { Aviso, Botao, Carregando, Cartao, ErroEstado, Pares, Secao, T, Tela, Tocavel } from '@/components/ui'
import { SeloMedicao } from '@/components/domain/status'
import { CorrecaoFolha, MotivoFolha } from '@/components/domain/acoes'
import { usePerfil } from '@/components/domain/acesso'

const ACAO: Record<string, string> = {
  criada: 'Registrada',
  aprovada: 'Aprovada',
  rejeitada: 'Rejeitada',
  corrigida: 'Corrigida',
  substituta: 'Criada como substituta',
  cancelada: 'Cancelada',
}

export default function MedicaoDetalhe() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const perfil = usePerfil()
  const { data, isLoading, error, refetch } = useMedicao(id)
  const [corrigindo, setCorrigindo] = React.useState(false)
  const [cancelando, setCancelando] = React.useState(false)
  const [rejeitando, setRejeitando] = React.useState(false)
  const aprovar = useRepoMutation('aprovarMedicao', { sucesso: (m) => `Medição #${m.numero} aprovada` })
  const rejeitar = useRepoMutation('rejeitarMedicao', { sucesso: (m) => `Medição #${m.numero} rejeitada`, onSuccess: () => setRejeitando(false) })
  const cancelar = useRepoMutation('cancelarMedicao', { sucesso: (m) => `Medição #${m.numero} cancelada`, onSuccess: () => setCancelando(false) })

  const m = data?.medicao
  const fechada = !!m?.fechada_em
  const podeEditar = !!m && !fechada && pode(perfil, 'medicaoNova')
  const mostrarCorrigir = podeEditar && podeCorrigir(m!)
  const mostrarCancelar = podeEditar && perfil === 'GESTOR' && podeCancelar(m!)
  const mostrarAprovacao = !!m && perfil === 'GESTOR' && m.status === 'pendente_aprovacao'

  return (
    <>
      <Stack.Screen options={{ title: m ? `Medição #${m.numero}` : 'Medição' }} />
      <Tela>
        {isLoading ? (
          <Carregando />
        ) : error || !data || !m ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : (
          <>
            <Cartao style={{ alignItems: 'center', gap: 6, paddingVertical: esp.xl }}>
              <SeloMedicao status={m.status} />
              <T v="numeroGrande" style={[{ fontSize: 34, lineHeight: 40, marginTop: esp.xs }, (m.status === 'corrigida' || m.status === 'cancelada') && { textDecorationLine: 'line-through', color: cor.textoTerc }]}>
                {brl(m.valor_calculado)}
              </T>
              <T v="pequeno" style={{ textAlign: 'center' }}>
                {qtd(m.quantidade, m.unidade)} × {brl(m.valor_unitario)}/{UNIDADE_LABEL[m.unidade]}
              </T>
              <T v="corpoForte" style={{ textAlign: 'center' }}>
                {m.servico_nome}
              </T>
            </Cartao>

            {m.status === 'corrigida' && m.substituida_por_id && (
              <Tocavel onPress={() => router.replace(`/medicao/${m.substituida_por_id}`)} accessibilityRole="button">
                <Aviso tom="info" icone="corner-up-right" titulo="Esta medição foi corrigida">
                  Ela continua no histórico e não entra no pagamento. Toque para ver a medição que a substitui.
                </Aviso>
              </Tocavel>
            )}
            {m.substitui_id && (
              <Tocavel onPress={() => router.push(`/medicao/${m.substitui_id}`)} accessibilityRole="button">
                <Aviso tom="neutro" icone="corner-down-left" titulo="Substitui uma medição corrigida">
                  Toque para ver a medição original, preservada com o motivo da correção.
                </Aviso>
              </Tocavel>
            )}
            {m.status === 'pendente_aprovacao' && perfil !== 'GESTOR' && (
              <Aviso tom="alerta" icone="clock" titulo="Aguardando aprovação do gestor">
                Só entra no pagamento depois de aprovada.
              </Aviso>
            )}
            {fechada && (
              <Aviso tom="neutro" icone="lock" titulo={`Já entrou no fechamento${m.fechada_em?.fechamento_codigo ? ` ${m.fechada_em.fechamento_codigo}` : ''}`}>
                Por isso não pode mais ser corrigida nem cancelada. Um ajuste deve ser lançado no próximo período.
              </Aviso>
            )}

            {mostrarAprovacao && (
              <View style={{ flexDirection: 'row', gap: esp.md }}>
                <Botao titulo="Rejeitar" icone="x" variante="secundario" onPress={() => setRejeitando(true)} style={{ flex: 1 }} />
                <Botao titulo="Aprovar" icone="check" variante="sucesso" carregando={aprovar.isPending} onPress={() => aprovar.mutate([m.id])} style={{ flex: 1.3 }} />
              </View>
            )}

            <Secao titulo="Detalhes">
              <Cartao style={{ paddingVertical: esp.xs }}>
                <Pares
                  itens={[
                    { rotulo: 'Funcionário', valor: `${m.funcionario_nome} (${m.funcionario_funcao})` },
                    { rotulo: 'Obra', valor: m.obra_nome },
                    { rotulo: 'Data de execução', valor: dataCurta(m.data) },
                    { rotulo: 'Preço unitário (na data)', valor: brl(m.valor_unitario) },
                    { rotulo: 'Registrado por', valor: m.medido_por_nome },
                    m.aprovado_por_nome ? { rotulo: 'Aprovado por', valor: m.aprovado_por_nome } : null,
                    { rotulo: 'Registrado em', valor: dataHora(m.created_at) },
                    m.observacao ? { rotulo: 'Observação', valor: m.observacao } : null,
                  ]}
                />
              </Cartao>
            </Secao>

            {data.cadeia.length > 1 && (
              <Secao titulo="Cadeia de correções">
                <Cartao style={{ gap: esp.md }}>
                  {data.cadeia.map((c, i) => (
                    <Tocavel key={c.id} disabled={c.id === m.id} onPress={() => router.replace(`/medicao/${c.id}`)} accessibilityRole="button">
                      <View style={{ flexDirection: 'row', gap: esp.md, alignItems: 'center' }}>
                        <View style={{ alignItems: 'center', width: 20 }}>
                          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.id === m.id ? cor.marca : cor.bordaForte }} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <T v="corpoForte" style={{ fontSize: 14 }}>
                            #{c.numero} · {qtd(c.quantidade, c.unidade)} · {brl(c.valor_calculado)}
                          </T>
                          <T v="legenda">{i === 0 ? 'Original' : 'Substituta'} · {dataHora(c.created_at)}</T>
                        </View>
                        <SeloMedicao status={c.status} />
                      </View>
                    </Tocavel>
                  ))}
                </Cartao>
              </Secao>
            )}

            <Secao titulo="Histórico">
              <Cartao style={{ gap: esp.lg }}>
                {data.historico.map((h) => (
                  <View key={h.id} style={{ flexDirection: 'row', gap: esp.md }}>
                    <Feather name={h.acao === 'aprovada' ? 'check-circle' : h.acao === 'rejeitada' || h.acao === 'cancelada' ? 'x-circle' : h.acao === 'corrigida' || h.acao === 'substituta' ? 'repeat' : 'plus-circle'} size={18} color={cor.textoSec} style={{ marginTop: 1 }} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <T v="corpoForte" style={{ fontSize: 14 }}>
                        {ACAO[h.acao] ?? h.acao}
                        {h.medicao_numero && h.medicao_numero !== m.numero ? ` · #${h.medicao_numero}` : ''}
                      </T>
                      {h.acao === 'corrigida' && (
                        <T v="pequeno">
                          Quantidade de {h.valor_anterior} para {h.valor_novo}
                        </T>
                      )}
                      {!!h.motivo && <T v="pequeno">{h.motivo}</T>}
                      <T v="legenda">
                        {h.alterado_por_nome} · {dataHora(h.data_alteracao)}
                      </T>
                    </View>
                  </View>
                ))}
              </Cartao>
            </Secao>

            {(mostrarCorrigir || mostrarCancelar) && (
              <View style={{ gap: esp.sm }}>
                {mostrarCorrigir && <Botao titulo="Corrigir medição" icone="edit-3" variante="escuro" onPress={() => setCorrigindo(true)} />}
                {mostrarCancelar && <Botao titulo="Cancelar medição" icone="slash" variante="fantasma" onPress={() => setCancelando(true)} />}
                <T v="legenda" style={{ textAlign: 'center' }}>
                  Nenhuma medição é apagada: correções e cancelamentos ficam no histórico com o motivo.
                </T>
              </View>
            )}

            <CorrecaoFolha m={m} aberta={corrigindo} aoFechar={() => setCorrigindo(false)} aoCorrigir={(novo) => router.replace(`/medicao/${novo}`)} />
            <MotivoFolha aberta={cancelando} aoFechar={() => setCancelando(false)} titulo={`Cancelar medição #${m.numero}`} descricao="A medição sai do pagamento, mas continua visível no histórico." rotuloBotao="Cancelar medição" carregando={cancelar.isPending} aoConfirmar={(motivo) => cancelar.mutate([m.id, motivo])} />
            <MotivoFolha aberta={rejeitando} aoFechar={() => setRejeitando(false)} titulo={`Rejeitar medição #${m.numero}`} descricao="A medição fica cancelada com o motivo no histórico. O engenheiro vê a decisão." rotuloBotao="Rejeitar" carregando={rejeitar.isPending} aoConfirmar={(motivo) => rejeitar.mutate([m.id, motivo])} />
          </>
        )}
      </Tela>
    </>
  )
}

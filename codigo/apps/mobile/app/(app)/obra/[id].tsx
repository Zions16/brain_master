import * as React from 'react'
import { View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { brl, dataCurta, qtd, UNIDADE_LABEL } from '@brain-master/demo'
import { useObra, useObraPainel, useRepoMutation } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { pode } from '@/lib/perfis'
import { Avatar, Aviso, Botao, Carregando, Cartao, ErroEstado, Folha, GradeIndicadores, GraficoColunas, Indicador, Pares, Progresso, Secao, Chips, T, Tela, Tocavel } from '@/components/ui'
import { ListaMedicoes, PagamentoItem } from '@/components/domain/listas'
import { SeloObra } from '@/components/domain/status'
import { Restrito, usePerfil } from '@/components/domain/acesso'

type Aba = 'geral' | 'equipe' | 'servicos' | 'medicoes' | 'pagamentos'

export default function ObraDetalhe() {
  return (
    <Restrito area="obras">
      <Conteudo />
    </Restrito>
  )
}

function Conteudo() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const perfil = usePerfil()
  const verPainel = perfil !== 'COMPRAS'
  const { data: o, isLoading, error, refetch } = useObra(id)
  const { data: p } = useObraPainel(id, verPainel)
  const [aba, setAba] = React.useState<Aba>('geral')
  const [status, setStatus] = React.useState(false)
  const alterar = useRepoMutation('alterarStatusObra', { sucesso: 'Situação da obra atualizada', onSuccess: () => setStatus(false) })

  const abas: Array<{ valor: Aba; rotulo: string }> = [
    { valor: 'geral', rotulo: 'Geral' },
    ...(verPainel ? ([{ valor: 'equipe', rotulo: 'Equipe' }, { valor: 'servicos', rotulo: 'Serviços' }, { valor: 'medicoes', rotulo: 'Medições' }] as const) : []),
    ...(perfil === 'GESTOR' || perfil === 'FINANCEIRO' ? ([{ valor: 'pagamentos', rotulo: 'Pagamentos' }] as const) : []),
  ]

  return (
    <>
      <Stack.Screen options={{ title: o?.codigo ?? 'Obra' }} />
      <Tela>
        {isLoading ? (
          <Carregando />
        ) : error || !o ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : (
          <>
            <View style={{ gap: 6 }}>
              <SeloObra status={o.status} />
              <T v="display" style={{ fontSize: 24, lineHeight: 30 }}>
                {o.nome}
              </T>
              <T v="pequeno">
                {o.tipo} · {o.cliente}
              </T>
              <T v="legenda">
                {o.endereco}, {o.cidade}
              </T>
            </View>

            {perfil !== 'FUNCIONARIO' && perfil !== 'COMPRAS' && o.status === 'ativa' && pode(perfil, 'medicaoNova') && (
              <View style={{ flexDirection: 'row', gap: esp.md }}>
                <Botao titulo="Nova medição" icone="plus" onPress={() => router.push({ pathname: '/medicao/nova', params: { obra: o.id } })} style={{ flex: 1 }} />
                {perfil === 'GESTOR' && <Botao titulo="Situação" icone="sliders" variante="secundario" onPress={() => setStatus(true)} style={{ flex: 0.8 }} />}
              </View>
            )}
            {perfil === 'GESTOR' && o.status !== 'ativa' && <Botao titulo="Alterar situação da obra" icone="sliders" variante="secundario" onPress={() => setStatus(true)} />}
            {perfil === 'COMPRAS' && <Aviso tom="neutro" icone="eye-off">O perfil Compras vê a obra sem valores de mão de obra.</Aviso>}

            {abas.length > 1 && <Chips valor={aba} aoMudar={setAba} opcoes={abas} />}

            {aba === 'geral' && (
              <>
                <Cartao style={{ gap: esp.md }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <T v="pequeno">Avanço físico</T>
                    <T v="numero">{o.avanco_fisico}%</T>
                  </View>
                  <Progresso valor={o.avanco_fisico} rotulo="Avanço físico" />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <T v="pequeno">Prazo decorrido</T>
                    <T v="numero">{o.progresso_prazo}%</T>
                  </View>
                  <Progresso valor={o.progresso_prazo} cor={o.progresso_prazo > o.avanco_fisico + 10 ? cor.perigo : '#2563eb'} rotulo="Prazo decorrido" />
                  {o.status === 'ativa' && o.progresso_prazo > o.avanco_fisico + 10 && (
                    <T v="legenda" cor={cor.perigo}>
                      O prazo avança mais rápido que a obra.
                    </T>
                  )}
                </Cartao>
                {perfil !== 'COMPRAS' && (
                  <GradeIndicadores>
                    <Indicador rotulo="Produção aprovada" valor={brl(o.total_produzido)} icone="trending-up" />
                    <Indicador rotulo="Em aberto" valor={brl(o.producao_em_aberto)} dica="aprovado, sem fechamento" icone="layers" />
                    <Indicador rotulo="Pago" valor={brl(o.total_pago)} icone="check-circle" />
                    <Indicador rotulo="Aguardando aprovação" valor={String(o.pendentes_aprovacao)} dica="medições" icone="clock" />
                  </GradeIndicadores>
                )}
                {p && (
                  <Secao titulo="Produção semanal">
                    <Cartao>
                      <GraficoColunas dados={p.serie.map((s) => ({ rotulo: s.rotulo, valor: s.valor }))} />
                    </Cartao>
                  </Secao>
                )}
                <Secao titulo="Dados da obra">
                  <Cartao style={{ paddingVertical: esp.xs }}>
                    <Pares
                      itens={[
                        { rotulo: 'Código', valor: o.codigo },
                        { rotulo: 'Engenheiro responsável', valor: o.engenheiro_nome },
                        { rotulo: 'Início', valor: dataCurta(o.data_inicio) },
                        { rotulo: 'Término previsto', valor: dataCurta(o.data_prev_fim) },
                        { rotulo: 'Pagamento da equipe', valor: o.periodicidade.charAt(0).toUpperCase() + o.periodicidade.slice(1) },
                        perfil === 'GESTOR' || perfil === 'FINANCEIRO' ? { rotulo: 'Valor do contrato', valor: brl(o.valor_contrato) } : null,
                        { rotulo: 'Equipe ativa', valor: `${o.equipe_ativa} pessoas` },
                      ]}
                    />
                  </Cartao>
                </Secao>
              </>
            )}

            {aba === 'equipe' && p && (
              <Cartao style={{ padding: 0, overflow: 'hidden' }}>
                {p.equipe.map((f, i) => (
                  <Tocavel key={f.id} onPress={() => router.push(`/funcionario/${f.id}`)} accessibilityRole="button">
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md, padding: esp.lg, borderTopWidth: i ? 0.5 : 0, borderTopColor: cor.borda, opacity: f.ativo ? 1 : 0.55 }}>
                      <Avatar nome={f.nome} tamanho={38} />
                      <View style={{ flex: 1 }}>
                        <T v="corpoForte" style={{ fontSize: 14 }} numberOfLines={1}>
                          {f.nome}
                        </T>
                        <T v="legenda">
                          {f.funcao} · {f.medicoes} medições{f.ativo ? '' : ' · inativo'}
                        </T>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <T v="numero" style={{ fontSize: 14 }}>
                          {brl(f.total_produzido)}
                        </T>
                        <T v="legenda">{brl(f.em_aberto)} em aberto</T>
                      </View>
                    </View>
                  </Tocavel>
                ))}
              </Cartao>
            )}

            {aba === 'servicos' && p && (
              <View style={{ gap: esp.sm }}>
                {p.servicos.map((s) => (
                  <Tocavel key={s.id} onPress={() => router.push(`/servico/${s.id}`)} accessibilityRole="button">
                    <Cartao style={{ gap: esp.sm, padding: esp.md + 2, opacity: s.ativo ? 1 : 0.6 }}>
                      <View style={{ flexDirection: 'row', gap: esp.sm }}>
                        <T v="corpoForte" style={{ flex: 1, fontSize: 14 }} numberOfLines={2}>
                          {s.nome}
                        </T>
                        <T v="numero" style={{ fontSize: 14 }}>
                          {brl(s.valor_pagamento)}/{UNIDADE_LABEL[s.unidade_medida]}
                        </T>
                      </View>
                      <Progresso valor={s.percentual} cor="#0d9488" rotulo={`${s.nome}: ${s.percentual}% executado`} />
                      <T v="legenda">
                        {qtd(s.executado, s.unidade_medida)} de {qtd(s.quantidade_prevista, s.unidade_medida)} ({s.percentual}%) · {brl(s.valor_produzido)}
                      </T>
                    </Cartao>
                  </Tocavel>
                ))}
              </View>
            )}

            {aba === 'medicoes' && p && <ListaMedicoes itens={p.ultimas} mostrarFuncionario />}
            {aba === 'medicoes' && p && <Botao titulo="Ver todas as medições" variante="secundario" onPress={() => router.push('/medicoes')} />}

            {aba === 'pagamentos' && p && (
              <Cartao style={{ padding: 0, overflow: 'hidden' }}>
                {p.pagamentos.length === 0 ? (
                  <T v="pequeno" style={{ padding: esp.lg }}>
                    Nenhum pagamento gerado para esta obra.
                  </T>
                ) : (
                  p.pagamentos
                    .slice()
                    .sort((a, b) => (a.periodo_fim < b.periodo_fim ? 1 : -1))
                    .slice(0, 20)
                    .map((pg, i) => <PagamentoItem key={pg.id} p={{ ...pg, obra_nome: o.nome }} mostrarFuncionario={false} primeiro={i === 0} />)
                )}
              </Cartao>
            )}

            <Folha aberta={status} aoFechar={() => setStatus(false)} titulo="Situação da obra" descricao="Pausar não apaga nada: as medições e pagamentos continuam no histórico.">
              {(['ativa', 'pausada', 'encerrada'] as const).map((st) => (
                <Botao key={st} titulo={st === 'ativa' ? 'Em andamento' : st === 'pausada' ? 'Pausada' : 'Encerrada'} variante={o.status === st ? 'escuro' : 'secundario'} carregando={alterar.isPending && alterar.variables?.[1] === st} onPress={() => (o.status === st ? setStatus(false) : alterar.mutate([o.id, st]))} />
              ))}
            </Folha>
          </>
        )}
      </Tela>
    </>
  )
}

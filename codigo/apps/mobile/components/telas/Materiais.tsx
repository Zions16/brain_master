import * as React from 'react'
import { View } from 'react-native'
import { dataCurta, num, primeiroNome } from '@brain-master/demo'
import { useMateriais } from '@/data/hooks'
import { useSessao } from '@/lib/sessao'
import { cor, esp } from '@/constants/theme'
import { Aviso, Busca, Cabecalho, Carregando, Cartao, ErroEstado, GradeIndicadores, Indicador, Progresso, Secao, Segmentado, Selo, T, Tela } from '@/components/ui'
import { SinoNotificacoes, saudacao } from './InicioGestor'

export function Materiais({ inicio }: { inicio?: boolean }) {
  const nome = useSessao((s) => s.usuario?.nome) ?? ''
  const { data: d, isLoading, error, refetch } = useMateriais()
  const [aba, setAba] = React.useState<'estoque' | 'solicitacoes' | 'movimentos'>('estoque')
  const [busca, setBusca] = React.useState('')
  const baixos = d?.materiais.filter((m) => m.estoque_atual < m.estoque_minimo) ?? []
  const lista = (d?.materiais ?? []).filter((m) => !busca || `${m.nome} ${m.obra_nome}`.toLowerCase().includes(busca.toLowerCase()))
  return (
    <Tela abas>
      {inicio ? (
        <Cabecalho titulo={`${saudacao()}, ${primeiroNome(nome)}`} subtitulo="Materiais, estoque e solicitações" acoes={<SinoNotificacoes />} />
      ) : (
        <Cabecalho voltar titulo="Materiais" sobretitulo="Prévia da Fase 2" subtitulo="Estoque e solicitações por obra" />
      )}
      <Aviso tom="marca" icone="eye" titulo="Prévia da Fase 2 (somente leitura)">
        O módulo de materiais ainda não tem regras de negócio definidas. Esta tela mostra apenas como as informações devem aparecer.
      </Aviso>
      {isLoading ? (
        <Carregando />
      ) : error || !d ? (
        <ErroEstado erro={error} aoTentar={refetch} />
      ) : (
        <>
          <GradeIndicadores>
            <Indicador rotulo="Itens em estoque" valor={String(d.materiais.length)} icone="package" />
            <Indicador rotulo="Abaixo do mínimo" valor={String(baixos.length)} icone="alert-triangle" />
            <Indicador rotulo="Solicitações abertas" valor={String(d.solicitacoes.filter((s) => s.status !== 'atendida').length)} icone="inbox" />
            <Indicador rotulo="Movimentações" valor={String(d.movimentacoes.length)} dica="últimos registros" icone="repeat" />
          </GradeIndicadores>
          <Segmentado
            valor={aba}
            aoMudar={setAba}
            opcoes={[
              { valor: 'estoque', rotulo: 'Estoque' },
              { valor: 'solicitacoes', rotulo: 'Pedidos' },
              { valor: 'movimentos', rotulo: 'Movimentos' },
            ]}
          />
          {aba === 'estoque' && (
            <Secao titulo="Estoque por obra">
              <Busca valor={busca} aoMudar={setBusca} placeholder="Buscar material ou obra" />
              <View style={{ gap: esp.sm }}>
                {lista.map((m) => {
                  const baixo = m.estoque_atual < m.estoque_minimo
                  return (
                    <Cartao key={m.id} style={{ gap: esp.sm, padding: esp.md + 2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: esp.sm }}>
                        <View style={{ flex: 1 }}>
                          <T v="corpoForte" style={{ fontSize: 14 }}>
                            {m.nome}
                          </T>
                          <T v="legenda">
                            {m.obra_nome} · {m.categoria}
                          </T>
                        </View>
                        {baixo ? <Selo tom="perigo" icone="alert-triangle">Abaixo do mínimo</Selo> : <Selo tom="sucesso" icone="check">Ok</Selo>}
                      </View>
                      <Progresso valor={(m.estoque_atual / Math.max(m.estoque_minimo * 2, 1)) * 100} cor={baixo ? cor.perigo : cor.sucesso} rotulo={`Estoque de ${m.nome}`} />
                      <T v="legenda">
                        Em estoque: {num(m.estoque_atual)} · mínimo: {num(m.estoque_minimo)} (unidade: {m.unidade})
                      </T>
                    </Cartao>
                  )
                })}
              </View>
            </Secao>
          )}
          {aba === 'solicitacoes' && (
            <View style={{ gap: esp.sm }}>
              {d.solicitacoes.map((s) => (
                <Cartao key={s.id} style={{ gap: 4, padding: esp.md + 2 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: esp.sm }}>
                    <T v="corpoForte" style={{ fontSize: 14, flex: 1 }} numberOfLines={1}>
                      {s.material}
                    </T>
                    <Selo tom={s.status === 'atendida' ? 'sucesso' : s.status === 'em_cotacao' ? 'info' : 'alerta'} icone={s.status === 'atendida' ? 'check' : 'clock'}>
                      {s.status === 'atendida' ? 'Atendida' : s.status === 'em_cotacao' ? 'Em cotação' : 'Aberta'}
                    </Selo>
                  </View>
                  <T v="pequeno">
                    {s.codigo} · {num(s.quantidade)} {s.unidade} · {s.obra_nome}
                  </T>
                  <T v="legenda">
                    {s.solicitante} · {dataCurta(s.data)}
                    {s.urgencia === 'alta' ? ' · urgente' : ''}
                  </T>
                </Cartao>
              ))}
            </View>
          )}
          {aba === 'movimentos' && (
            <View style={{ gap: esp.sm }}>
              {d.movimentacoes.slice(0, 30).map((m) => (
                <Cartao key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md, padding: esp.md + 2 }}>
                  <Selo tom={m.tipo === 'entrada' ? 'sucesso' : 'neutro'} icone={m.tipo === 'entrada' ? 'arrow-down-left' : 'arrow-up-right'}>
                    {m.tipo === 'entrada' ? 'Entrada' : 'Saída'}
                  </Selo>
                  <View style={{ flex: 1 }}>
                    <T v="corpo" style={{ fontSize: 14 }} numberOfLines={1}>
                      {num(m.quantidade)} {m.unidade} · {m.material}
                    </T>
                    <T v="legenda" numberOfLines={1}>
                      {m.obra_nome} · {dataCurta(m.data)} · {m.responsavel}
                    </T>
                  </View>
                </Cartao>
              ))}
            </View>
          )}
        </>
      )}
    </Tela>
  )
}

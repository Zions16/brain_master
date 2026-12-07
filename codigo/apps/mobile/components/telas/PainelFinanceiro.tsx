import * as React from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { brl, brlCompact, dataCurta, primeiroNome, rotuloPeriodo, type Periodicidade } from '@brain-master/demo'
import { useFinanceiro } from '@/data/hooks'
import { useSessao } from '@/lib/sessao'
import { esp } from '@/constants/theme'
import { Botao, Cabecalho, Carregando, Cartao, ColunasDuplas, ErroEstado, GradeIndicadores, Indicador, ItemLista, Pares, Secao, Segmentado, T, Tela } from '@/components/ui'
import { PagamentoItem } from '@/components/domain/listas'
import { SinoNotificacoes, saudacao } from './InicioGestor'

export function PainelFinanceiro({ inicio }: { inicio?: boolean }) {
  const nome = useSessao((s) => s.usuario?.nome) ?? ''
  const [per, setPer] = React.useState<Periodicidade>('semanal')
  const { data: d, isLoading, error, refetch } = useFinanceiro(per)
  return (
    <Tela abas>
      {inicio ? (
        <Cabecalho titulo={`${saudacao()}, ${primeiroNome(nome)}`} subtitulo="Folha, fechamento e pagamentos" acoes={<SinoNotificacoes />} />
      ) : (
        <Cabecalho voltar titulo="Financeiro" subtitulo="Custo de mão de obra e pagamentos" />
      )}
      <View style={{ flexDirection: 'row', gap: esp.md }}>
        <Botao titulo="Fechar período" icone="lock" onPress={() => router.push('/fechamento')} style={{ flex: 1 }} />
        <Botao titulo="Folha" icone="file-text" variante="secundario" onPress={() => router.push('/folha')} style={{ flex: 1 }} />
      </View>
      <Segmentado
        valor={per}
        aoMudar={setPer}
        opcoes={[
          { valor: 'semanal', rotulo: 'Semana' },
          { valor: 'quinzenal', rotulo: 'Quinzena' },
          { valor: 'mensal', rotulo: 'Mês' },
        ]}
      />
      {isLoading ? (
        <Carregando />
      ) : error || !d ? (
        <ErroEstado erro={error} aoTentar={refetch} />
      ) : (
        <>
          <GradeIndicadores>
            <Indicador rotulo="Pagamentos pendentes" valor={brl(d.pendente_valor)} dica={`${d.pendente_qtd} gerados em fechamentos`} icone="credit-card" escuro onPress={() => router.push('/pagamentos')} />
            <Indicador rotulo="Produção em aberto" valor={brl(d.em_aberto)} dica="aprovada, ainda sem fechamento" icone="layers" />
            <Indicador rotulo={`Produção da ${per === 'semanal' ? 'semana' : per === 'quinzenal' ? 'quinzena' : 'mês'}`} valor={brl(d.producao_periodo)} dica={rotuloPeriodo(d.periodo.inicio, d.periodo.fim)} icone="trending-up" />
            <Indicador rotulo="Pago em 30 dias" valor={brl(d.pago_30d)} dica={`${brl(d.aguardando_aprovacao)} aguardando aprovação`} icone="check-circle" />
          </GradeIndicadores>

          <Secao titulo="Produção × pagamentos">
            <Cartao>
              <ColunasDuplas dados={d.mensal.map((m) => ({ rotulo: m.rotulo, a: m.producao, b: m.pago }))} series={['Produção aprovada', 'Pago']} />
            </Cartao>
          </Secao>

          <Secao titulo="Próximos pagamentos" acao="Todos" aoAcionar={() => router.push('/pagamentos')}>
            <Cartao style={{ padding: 0, overflow: 'hidden' }}>
              {d.proximos.length === 0 ? (
                <T v="pequeno" style={{ padding: esp.lg }}>
                  Nenhum pagamento pendente.
                </T>
              ) : (
                d.proximos.map((p, i) => <PagamentoItem key={p.id} p={p} primeiro={i === 0} onPress={() => router.push('/pagamentos')} />)
              )}
            </Cartao>
          </Secao>

          <Secao titulo="Por obra no período">
            <Cartao style={{ paddingVertical: esp.xs }}>
              <Pares
                itens={d.por_obra.map((o) => ({
                  rotulo: `${o.obra} · ${o.periodicidade}`,
                  valor: (
                    <View style={{ alignItems: 'flex-end' }}>
                      <T v="numero" style={{ fontSize: 14 }}>
                        {brlCompact(o.producao_periodo)}
                      </T>
                      <T v="legenda">{brlCompact(o.em_aberto)} em aberto</T>
                    </View>
                  ),
                }))}
              />
            </Cartao>
          </Secao>

          <Secao titulo="Últimos fechamentos" acao="Histórico" aoAcionar={() => router.push('/fechamentos')}>
            <Cartao style={{ padding: 0, overflow: 'hidden' }}>
              {d.ultimos_fechamentos.map((f, i) => (
                <ItemLista key={f.id} primeiro={i === 0} icone="archive" titulo={`${f.codigo} · ${brl(f.valor_total)}`} descricao={`${dataCurta(f.periodo_inicio)} a ${dataCurta(f.periodo_fim)} · ${f.total_funcionarios} funcionários`} onPress={() => router.push(`/fechamento/${f.id}`)} />
              ))}
            </Cartao>
          </Secao>
          <Botao titulo="Relatórios" icone="bar-chart-2" variante="secundario" onPress={() => router.push('/relatorios')} />
        </>
      )}
    </Tela>
  )
}

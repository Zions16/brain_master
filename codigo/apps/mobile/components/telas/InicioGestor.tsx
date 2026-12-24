import * as React from 'react'
import { ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { brl, brlCompact, primeiroNome } from '@brain-master/demo'
import { useDashboard, useEmpresa, useNotificacoes } from '@/data/hooks'
import { useSessao } from '@/lib/sessao'
import { cor, esp } from '@/constants/theme'
import { Aviso, Botao, BotaoIcone, Cabecalho, Carregando, Cartao, ErroEstado, GradeIndicadores, GraficoColunas, Indicador, Ranking, Secao, T, Tela, Tocavel } from '@/components/ui'
import { AtividadeItem, ListaMedicoes, ObraCartao } from '@/components/domain/listas'

export function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export function SinoNotificacoes() {
  const { data } = useNotificacoes()
  return <BotaoIcone icone="bell" rotulo="Notificações" ponto={!!data?.some((n) => !n.lida)} onPress={() => router.push('/notificacoes')} />
}

export function InicioGestor() {
  const nome = useSessao((s) => s.usuario?.nome) ?? ''
  const { data: empresa } = useEmpresa()
  const { data: d, isLoading, error, refetch } = useDashboard()
  const variacao = d && d.producao_mes_anterior > 0 ? ((d.producao_mes - d.producao_mes_anterior) / d.producao_mes_anterior) * 100 : undefined

  return (
    <Tela abas>
      <Cabecalho titulo={`${saudacao()}, ${primeiroNome(nome)}`} subtitulo={empresa ? `Visão geral da ${empresa.nome}` : undefined} acoes={<SinoNotificacoes />} />
      <View style={{ flexDirection: 'row', gap: esp.md }}>
        <Botao titulo="Nova medição" icone="plus" onPress={() => router.push('/medicao/nova')} style={{ flex: 1 }} />
        <Botao titulo="Fechar período" icone="lock" variante="secundario" onPress={() => router.push('/fechamento')} style={{ flex: 1 }} />
      </View>

      {isLoading ? (
        <Carregando />
      ) : error || !d ? (
        <ErroEstado erro={error} aoTentar={refetch} />
      ) : (
        <>
          <GradeIndicadores>
            <Indicador rotulo="Total a pagar" valor={brl(d.a_pagar_total)} dica={`${d.pagamentos_pendentes_qtd} pagamentos pendentes + produção em aberto`} icone="credit-card" escuro onPress={() => router.push('/financeiro')} />
            <Indicador rotulo="Produção no mês" valor={brl(d.producao_mes)} variacao={variacao} dica="vs. mês anterior" icone="trending-up" />
            <Indicador rotulo="Obras em andamento" valor={String(d.obras_ativas)} dica={`de ${d.obras_total} obras cadastradas`} icone="briefcase" onPress={() => router.push('/obras')} />
            <Indicador rotulo="Funcionários ativos" valor={String(d.funcionarios_ativos)} dica={`${d.funcionarios_em_campo} com produção nos últimos 7 dias`} icone="users" onPress={() => router.push('/funcionarios')} />
          </GradeIndicadores>

          {d.pendentes_aprovacao_qtd > 0 && (
            <Tocavel onPress={() => router.push('/aprovacoes')} accessibilityRole="button">
              <Aviso tom="alerta" icone="clock" titulo={`${d.pendentes_aprovacao_qtd} ${d.pendentes_aprovacao_qtd === 1 ? 'medição aguarda' : 'medições aguardam'} sua aprovação`}>
                {`Somam ${brl(d.pendentes_aprovacao_valor)} e só entram no pagamento depois de aprovadas. Toque para revisar.`}
              </Aviso>
            </Tocavel>
          )}

          <Secao titulo="Produção semanal" acao="Relatórios" aoAcionar={() => router.push('/relatorios')}>
            <Cartao>
              <T v="legenda" style={{ marginBottom: esp.sm }}>
                Custo de mão de obra aprovado, últimas 10 semanas
              </T>
              <GraficoColunas dados={d.serie_producao.map((x) => ({ rotulo: x.rotulo, valor: x.valor }))} formatar={brl} />
            </Cartao>
          </Secao>

          {d.alertas.filter((a) => a.id !== 'a-aprov').length > 0 && (
            <Secao titulo="Atenção">
              <View style={{ gap: esp.sm }}>
                {d.alertas
                  .filter((a) => a.id !== 'a-aprov')
                  .map((a) => (
                    <Tocavel key={a.id} onPress={() => router.push(a.href.replace('/financeiro/pagamentos', '/pagamentos').replace('/obras/', '/obra/') as never)} accessibilityRole="button">
                      <Aviso tom={a.severidade === 'critico' ? 'perigo' : a.severidade === 'atencao' ? 'alerta' : 'info'} icone={a.severidade === 'critico' ? 'alert-octagon' : a.severidade === 'atencao' ? 'alert-triangle' : 'info'} titulo={a.titulo}>
                        {a.descricao}
                      </Aviso>
                    </Tocavel>
                  ))}
              </View>
            </Secao>
          )}

          <Secao titulo="Obras em andamento" acao="Ver todas" aoAcionar={() => router.push('/obras')}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -esp.lg }} contentContainerStyle={{ gap: esp.md, paddingHorizontal: esp.lg }} snapToInterval={300 + esp.md} decelerationRate="fast">
              {d.obras
                .filter((o) => o.status === 'ativa')
                .map((o) => (
                  <View key={o.id} style={{ width: 300 }}>
                    <ObraCartao o={o} />
                  </View>
                ))}
            </ScrollView>
          </Secao>

          <Secao titulo="Custo por obra (30 dias)">
            <Cartao>
              <Ranking itens={d.custo_por_obra.map((c) => ({ rotulo: c.obra, valor: c.custo }))} formatar={brlCompact} />
            </Cartao>
          </Secao>

          <Secao titulo="Últimas medições" acao="Ver todas" aoAcionar={() => router.push('/medicoes')}>
            <ListaMedicoes itens={d.ultimas_medicoes} mostrarFuncionario />
          </Secao>

          <Secao titulo="Atividade recente">
            <Cartao style={{ padding: 0 }}>
              {d.atividades.slice(0, 6).map((a, i) => (
                <AtividadeItem key={a.id} descricao={a.descricao} autor={a.autor} data={a.data} primeiro={i === 0} />
              ))}
            </Cartao>
          </Secao>
          <T v="legenda" style={{ textAlign: 'center' }} cor={cor.textoTerc}>
            Dados fictícios de demonstração.
          </T>
        </>
      )}
    </Tela>
  )
}

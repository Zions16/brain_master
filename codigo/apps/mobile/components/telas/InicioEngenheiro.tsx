import { MODO_DEMONSTRACAO } from '@/data'
import { PainelCampoApi } from '@/components/domain/PainelCampoApi'
import * as React from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { brl, primeiroNome, relativo } from '@brain-master/demo'
import { usePainelEngenheiro } from '@/data/hooks'
import { useSessao } from '@/lib/sessao'
import { esp } from '@/constants/theme'
import { Aviso, BotaoFlutuante, Cabecalho, Carregando, Cartao, ErroEstado, GradeIndicadores, GraficoColunas, Indicador, Secao, T, Tela, Vazio } from '@/components/ui'
import { ListaMedicoes, ObraCartao } from '@/components/domain/listas'
import { SeloMedicao } from '@/components/domain/status'
import { SinoNotificacoes, saudacao } from './InicioGestor'

export function InicioEngenheiro() {
  return MODO_DEMONSTRACAO ? <PainelDemo /> : <PainelCampoApi />
}

function PainelDemo() {
  const nome = useSessao((s) => s.usuario?.nome) ?? ''
  const { data: d, isLoading, error, refetch } = usePainelEngenheiro()
  return (
    <View style={{ flex: 1 }}>
      <Tela abas>
        <Cabecalho titulo={`${saudacao()}, ${primeiroNome(nome)}`} subtitulo="Suas obras e medições de campo" acoes={<SinoNotificacoes />} />
        {isLoading ? (
          <Carregando />
        ) : error || !d ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : (
          <>
            <GradeIndicadores>
              <Indicador rotulo="Medições hoje" valor={String(d.hoje.length)} dica={d.hoje.length ? brl(d.hoje.reduce((a, m) => a + m.valor_calculado, 0)) : 'Nenhuma ainda'} icone="clipboard" />
              <Indicador rotulo="Aguardando gestor" valor={String(d.aguardando.length)} dica="só entram no pagamento depois de aprovadas" icone="clock" />
              <Indicador rotulo="Obras vinculadas" valor={String(d.obras.length)} icone="briefcase" />
              <Indicador rotulo="Equipe em campo" valor={String(d.equipe)} dica="funcionários ativos nas suas obras" icone="users" onPress={() => router.push('/funcionarios')} />
            </GradeIndicadores>

            <Aviso tom="info" icone="info" titulo="Como funciona sua medição">
              As medições que você registra ficam pendentes até o gestor aprovar. Corrigir nunca apaga: cria uma nova medição com o motivo.
            </Aviso>

            <Secao titulo="Medições de hoje" acao="Todas" aoAcionar={() => router.push('/medicoes')}>
              <ListaMedicoes
                itens={d.hoje}
                vazio={
                  <Cartao>
                    <Vazio icone="clipboard" titulo="Nenhuma medição hoje" descricao="Registre o que a equipe produziu. O valor é calculado na hora." />
                  </Cartao>
                }
              />
            </Secao>

            <Secao titulo="Aguardando aprovação">
              <ListaMedicoes itens={d.aguardando.slice(0, 6)} vazio={<T v="pequeno">Nada pendente.</T>} />
            </Secao>

            {d.decididas.length > 0 && (
              <Secao titulo="Decisões do gestor">
                <Cartao style={{ gap: esp.md }}>
                  {d.decididas.map((h) => (
                    <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md }}>
                      <SeloMedicao status={h.acao === 'aprovada' ? 'ativa' : 'cancelada'} />
                      <View style={{ flex: 1 }}>
                        <T v="corpo" numberOfLines={1} style={{ fontSize: 14 }}>
                          #{h.medicao.numero} · {h.medicao.funcionario_nome}
                        </T>
                        <T v="legenda" numberOfLines={2}>
                          {h.acao === 'rejeitada' ? h.motivo : `${brl(h.medicao.valor_calculado)} · ${relativo(h.data_alteracao)}`}
                        </T>
                      </View>
                    </View>
                  ))}
                </Cartao>
              </Secao>
            )}

            <Secao titulo="Produção das suas obras">
              <Cartao>
                <GraficoColunas dados={d.semana.map((s) => ({ rotulo: s.rotulo, valor: s.valor }))} />
              </Cartao>
            </Secao>

            <Secao titulo="Suas obras">
              <View style={{ gap: esp.md }}>
                {d.obras.map((o) => (
                  <ObraCartao key={o.id} o={o} />
                ))}
              </View>
            </Secao>
            <View style={{ height: 64 }} />
          </>
        )}
      </Tela>
      <BotaoFlutuante titulo="Nova medição" icone="plus" onPress={() => router.push('/medicao/nova')} />
    </View>
  )
}

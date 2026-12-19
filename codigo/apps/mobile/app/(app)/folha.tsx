import * as React from 'react'
import { Pressable, View } from 'react-native'
import { Stack, router } from 'expo-router'
import { Feather } from '@expo/vector-icons'
import { brl, hojeISO, ultimosPeriodos, type Periodicidade } from '@brain-master/demo'
import { useFolha } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { toque } from '@/lib/toast'
import { Avatar, Carregando, Cartao, Chips, ErroEstado, GradeIndicadores, Indicador, Segmentado, T, Tela, Vazio } from '@/components/ui'
import { Restrito } from '@/components/domain/acesso'

export default function Folha() {
  return (
    <Restrito area="financeiro">
      <Conteudo />
    </Restrito>
  )
}

function Conteudo() {
  const [per, setPer] = React.useState<Periodicidade>('mensal')
  const periodos = ultimosPeriodos(hojeISO(), per, 4)
  const [inicio, setInicio] = React.useState(periodos[0].inicio)
  const periodo = periodos.find((p) => p.inicio === inicio) ?? periodos[0]
  const { data, isLoading, error, refetch } = useFolha(periodo.inicio, periodo.fim)
  const [aberto, setAberto] = React.useState<string | null>(null)
  const linhas = data?.linhas ?? []
  const tot = (k: 'producao' | 'pago' | 'pendente' | 'em_aberto' | 'aguardando_aprovacao') => linhas.reduce((a, l) => a + l[k], 0)
  return (
    <>
      <Stack.Screen options={{ title: 'Folha por produção' }} />
      <Tela>
        <Segmentado
          valor={per}
          aoMudar={(v) => {
            setPer(v)
            setInicio(ultimosPeriodos(hojeISO(), v, 1)[0].inicio)
          }}
          opcoes={[
            { valor: 'semanal', rotulo: 'Semana' },
            { valor: 'quinzenal', rotulo: 'Quinzena' },
            { valor: 'mensal', rotulo: 'Mês' },
          ]}
        />
        <Chips valor={periodo.inicio} aoMudar={setInicio} opcoes={periodos.map((p) => ({ valor: p.inicio, rotulo: p.rotulo }))} />
        {isLoading ? (
          <Carregando />
        ) : error ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : (
          <>
            <GradeIndicadores>
              <Indicador rotulo="Produção aprovada" valor={brl(tot('producao'))} dica={`${linhas.length} funcionários com produção`} icone="trending-up" escuro />
              <Indicador rotulo="Já pago" valor={brl(tot('pago'))} icone="check-circle" />
              <Indicador rotulo="Pendente de pagamento" valor={brl(tot('pendente'))} icone="clock" onPress={() => router.push('/pagamentos')} />
              <Indicador rotulo="Sem fechamento" valor={brl(tot('em_aberto'))} dica={`${brl(tot('aguardando_aprovacao'))} aguardando aprovação`} icone="layers" onPress={() => router.push('/fechamento')} />
            </GradeIndicadores>
            {linhas.length === 0 ? (
              <Vazio icone="file-text" titulo="Sem produção neste período" />
            ) : (
              <Cartao style={{ padding: 0, overflow: 'hidden' }}>
                {linhas.map((l, i) => {
                  const ab = aberto === l.funcionario_id
                  return (
                    <Pressable
                      key={l.funcionario_id}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: ab }}
                      onPress={() => {
                        toque()
                        setAberto(ab ? null : l.funcionario_id)
                      }}
                      style={{ padding: esp.lg, borderTopWidth: i ? 0.5 : 0, borderTopColor: cor.borda, gap: esp.sm }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md }}>
                        <Avatar nome={l.nome} tamanho={36} />
                        <View style={{ flex: 1 }}>
                          <T v="corpoForte" style={{ fontSize: 14 }} numberOfLines={1}>
                            {l.nome}
                          </T>
                          <T v="legenda">
                            {l.funcao} · {l.medicoes} medições
                          </T>
                        </View>
                        <T v="numero" style={{ fontSize: 14 }}>
                          {brl(l.producao)}
                        </T>
                        <Feather name={ab ? 'chevron-up' : 'chevron-down'} size={18} color={cor.textoTerc} />
                      </View>
                      {ab && (
                        <View style={{ gap: 6, paddingLeft: 48 }}>
                          {l.por_obra.map((o) => (
                            <View key={o.obra_id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                              <T v="legenda" style={{ flex: 1 }} numberOfLines={1}>
                                {o.obra}
                              </T>
                              <T v="legenda">{brl(o.valor)}</T>
                            </View>
                          ))}
                          <View style={{ height: 0.5, backgroundColor: cor.borda, marginVertical: 2 }} />
                          <Linha r="Pago" v={l.pago} />
                          <Linha r="Pendente" v={l.pendente} />
                          <Linha r="Sem fechamento" v={l.em_aberto} />
                          {l.aguardando_aprovacao > 0 && <Linha r="Aguardando aprovação" v={l.aguardando_aprovacao} />}
                        </View>
                      )}
                    </Pressable>
                  )
                })}
              </Cartao>
            )}
          </>
        )}
      </Tela>
    </>
  )
}

function Linha({ r, v }: { r: string; v: number }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <T v="legenda">{r}</T>
      <T v="legenda" cor={cor.texto}>
        {brl(v)}
      </T>
    </View>
  )
}

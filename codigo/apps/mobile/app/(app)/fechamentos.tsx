import * as React from 'react'
import { View } from 'react-native'
import { Stack, router } from 'expo-router'
import { brl, dataHora, rotuloPeriodo } from '@brain-master/demo'
import { useFechamentos } from '@/data/hooks'
import { esp } from '@/constants/theme'
import { Botao, Carregando, Cartao, ErroEstado, Selo, T, Tela, Tocavel, Vazio } from '@/components/ui'
import { Restrito } from '@/components/domain/acesso'

export default function Fechamentos() {
  return (
    <Restrito area="financeiro">
      <Lista />
    </Restrito>
  )
}

function Lista() {
  const { data, isLoading, error, refetch } = useFechamentos()
  return (
    <>
      <Stack.Screen options={{ title: 'Histórico de fechamentos' }} />
      <Tela>
        <Botao titulo="Fechar um período" icone="lock" onPress={() => router.push('/fechamento')} />
        {isLoading ? (
          <Carregando />
        ) : error ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : !data?.length ? (
          <Vazio icone="archive" titulo="Nenhum fechamento ainda" />
        ) : (
          <View style={{ gap: esp.sm }}>
            {data.map((f) => (
              <Tocavel key={f.id} onPress={() => router.push(`/fechamento/${f.id}`)} accessibilityRole="button" accessibilityLabel={`Fechamento ${f.codigo}`}>
                <Cartao style={{ gap: 6, padding: esp.md + 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.sm }}>
                    <T v="corpoForte" style={{ flex: 1 }}>
                      {f.codigo}
                    </T>
                    <T v="numero">{brl(f.valor_total)}</T>
                  </View>
                  <T v="pequeno">
                    {rotuloPeriodo(f.periodo_inicio, f.periodo_fim)} · {f.periodicidade}
                  </T>
                  <T v="legenda" numberOfLines={1}>
                    {f.obras.join(', ')}
                  </T>
                  <View style={{ flexDirection: 'row', gap: esp.sm, alignItems: 'center' }}>
                    {f.pendentes > 0 ? <Selo tom="alerta" icone="clock">{`${f.pendentes} a pagar`}</Selo> : <Selo tom="sucesso" icone="check">Tudo pago</Selo>}
                    <T v="legenda">
                      {f.fechado_por_nome} · {dataHora(f.fechado_em)}
                    </T>
                  </View>
                </Cartao>
              </Tocavel>
            ))}
          </View>
        )}
      </Tela>
    </>
  )
}

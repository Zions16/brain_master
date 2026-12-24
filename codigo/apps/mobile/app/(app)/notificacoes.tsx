import * as React from 'react'
import { View } from 'react-native'
import { Stack, router } from 'expo-router'
import { Feather } from '@expo/vector-icons'
import { relativo } from '@brain-master/demo'
import { useNotificacoes, useRepoMutation } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { Botao, Carregando, Cartao, ErroEstado, T, Tela, Tocavel, Vazio } from '@/components/ui'

/** Converte os links do web para as rotas do app. */
function rotaApp(href?: string): string | null {
  if (!href) return null
  if (href.startsWith('/obras/')) return href.replace('/obras/', '/obra/')
  if (href.startsWith('/medicoes/')) return href.replace('/medicoes/', '/medicao/')
  if (href.startsWith('/funcionarios/')) return href.replace('/funcionarios/', '/funcionario/')
  if (href.startsWith('/servicos/')) return href.replace('/servicos/', '/servico/')
  if (href === '/financeiro/pagamentos') return '/pagamentos'
  if (href === '/billing') return '/assinatura'
  if (href.startsWith('/fechamento/historico')) return '/fechamentos'
  return href
}

export default function Notificacoes() {
  const { data, isLoading, error, refetch } = useNotificacoes()
  const marcar = useRepoMutation('marcarNotificacoesLidas')
  const naoLidas = data?.filter((n) => !n.lida).length ?? 0
  return (
    <>
      <Stack.Screen options={{ title: 'Notificações' }} />
      <Tela>
        {naoLidas > 0 && <Botao titulo="Marcar todas como lidas" icone="check" variante="secundario" tamanho="sm" onPress={() => marcar.mutate([])} carregando={marcar.isPending} />}
        {isLoading ? (
          <Carregando />
        ) : error ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : !data?.length ? (
          <Vazio icone="bell" titulo="Nenhuma notificação" />
        ) : (
          <View style={{ gap: esp.sm }}>
            {data.map((n) => {
              const rota = rotaApp(n.href)
              return (
                <Tocavel key={n.id} disabled={!rota} onPress={() => rota && router.push(rota as never)} accessibilityRole="button">
                  <Cartao style={{ flexDirection: 'row', gap: esp.md, padding: esp.md + 2, backgroundColor: n.lida ? cor.superficie : cor.marcaFundo }}>
                    <Feather name={n.severidade === 'critico' ? 'alert-octagon' : n.severidade === 'atencao' ? 'alert-triangle' : 'info'} size={18} color={n.severidade === 'critico' ? cor.perigo : n.severidade === 'atencao' ? cor.alerta : cor.info} style={{ marginTop: 2 }} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <T v="corpoForte" style={{ fontSize: 14 }}>
                        {n.titulo}
                      </T>
                      <T v="pequeno">{n.descricao}</T>
                      <T v="legenda">{relativo(n.data)}</T>
                    </View>
                    {!n.lida && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: cor.marca, marginTop: 6 }} accessibilityLabel="Não lida" />}
                  </Cartao>
                </Tocavel>
              )
            })}
          </View>
        )}
      </Tela>
    </>
  )
}

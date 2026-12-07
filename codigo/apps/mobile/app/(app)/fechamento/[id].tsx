import * as React from 'react'
import { Share, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { brl, dataHora, rotuloPeriodo } from '@brain-master/demo'
import { useFechamento } from '@/data/hooks'
import { esp } from '@/constants/theme'
import { Aviso, Botao, Carregando, Cartao, ErroEstado, GradeIndicadores, Indicador, Pares, Secao, T, Tela } from '@/components/ui'
import { PagamentoItem } from '@/components/domain/listas'
import { Restrito } from '@/components/domain/acesso'

export default function FechamentoDetalhe() {
  return (
    <Restrito area="financeiro">
      <Conteudo />
    </Restrito>
  )
}

function Conteudo() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data: f, isLoading, error, refetch } = useFechamento(id)
  const pendentes = f?.pagamentos.filter((p) => p.status === 'pendente') ?? []

  function compartilhar() {
    if (!f) return
    const linhas = f.pagamentos.map((p) => `• ${p.funcionario_nome} (${p.obra_nome}): ${brl(p.valor_total)}`).join('\n')
    Share.share({
      message: `${f.empresa}\nFechamento ${f.codigo} · ${rotuloPeriodo(f.periodo_inicio, f.periodo_fim)}\n\n${linhas}\n\nTotal: ${brl(f.valor_total)}\n\nDocumento demonstrativo com dados fictícios (Brain Master).`,
    })
  }

  return (
    <>
      <Stack.Screen options={{ title: f?.codigo ?? 'Fechamento' }} />
      <Tela>
        {isLoading ? (
          <Carregando />
        ) : error || !f ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : (
          <>
            <View style={{ gap: 4 }}>
              <T v="legenda">{f.empresa}</T>
              <T v="titulo">Fechamento {f.codigo}</T>
              <T v="pequeno">{rotuloPeriodo(f.periodo_inicio, f.periodo_fim)} · {f.periodicidade}</T>
            </View>
            <GradeIndicadores>
              <Indicador rotulo="Total do fechamento" valor={brl(f.valor_total)} icone="lock" escuro />
              <Indicador rotulo="Pendentes de pagamento" valor={String(pendentes.length)} dica={brl(pendentes.reduce((a, p) => a + p.valor_total, 0))} icone="clock" />
            </GradeIndicadores>
            {pendentes.length > 0 && (
              <Aviso tom="alerta" icone="credit-card" titulo="Registre os pagamentos" acao={<Botao titulo="Ir para pagamentos" variante="secundario" tamanho="sm" onPress={() => router.push('/pagamentos')} style={{ alignSelf: 'flex-start', marginTop: esp.sm }} />}>
                Depois de pagar cada funcionário, marque o pagamento como realizado.
              </Aviso>
            )}
            <Cartao style={{ paddingVertical: esp.xs }}>
              <Pares
                itens={[
                  { rotulo: 'Obras', valor: f.obras.join(', ') },
                  { rotulo: 'Medições incluídas', valor: String(f.total_medicoes) },
                  { rotulo: 'Funcionários', valor: String(f.total_funcionarios) },
                  { rotulo: 'Fechado por', valor: f.fechado_por_nome },
                  { rotulo: 'Fechado em', valor: dataHora(f.fechado_em) },
                ]}
              />
            </Cartao>
            <Secao titulo="Pagamentos gerados">
              <Cartao style={{ padding: 0, overflow: 'hidden' }}>
                {f.pagamentos.map((p, i) => (
                  <PagamentoItem key={p.id} p={p} primeiro={i === 0} />
                ))}
              </Cartao>
            </Secao>
            <Botao titulo="Compartilhar resumo" icone="share-2" variante="secundario" onPress={compartilhar} />
          </>
        )}
      </Tela>
    </>
  )
}

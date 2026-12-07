// Assinatura: SOMENTE VISUAL. Nenhuma cobrança real, nenhum dado de cartão é coletado.
// Na Entrega 2 o checkout abre a página segura do Stripe (via API), nunca dentro do app.
import * as React from 'react'
import { View } from 'react-native'
import { Stack } from 'expo-router'
import { brl, dataCurta, diffDays, hojeISO, PLANOS, type StatusAssinatura } from '@brain-master/demo'
import { useAssinatura, useRepoMutation } from '@/data/hooks'
import { cor, esp, raio } from '@/constants/theme'
import { Aviso, Botao, Carregando, Cartao, ErroEstado, Folha, Pares, Progresso, Secao, Segmentado, Selo, T, Tela } from '@/components/ui'
import { SeloAssinatura } from '@/components/domain/status'
import { Restrito } from '@/components/domain/acesso'

export default function Assinatura() {
  return (
    <Restrito area="assinatura">
      <Conteudo />
    </Restrito>
  )
}

function Conteudo() {
  const { data: a, isLoading, error, refetch } = useAssinatura()
  const [planos, setPlanos] = React.useState(false)
  const estado = useRepoMutation('definirEstadoAssinatura')
  const trocar = useRepoMutation('trocarPlano', { sucesso: 'Plano alterado (simulação, nenhuma cobrança)', onSuccess: () => setPlanos(false) })
  const plano = PLANOS.find((p) => p.id === a?.plano) ?? PLANOS[1]
  const diasTrial = a ? Math.max(0, diffDays(a.trial_fim, hojeISO())) : 0
  return (
    <>
      <Stack.Screen options={{ title: 'Assinatura' }} />
      <Tela>
        <Aviso tom="neutro" icone="info">
          Tela demonstrativa: nenhuma cobrança é feita e nenhum dado de cartão é pedido.
        </Aviso>
        {isLoading ? (
          <Carregando />
        ) : error || !a ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : (
          <>
            <Cartao escuro style={{ gap: esp.sm, borderTopWidth: 3, borderTopColor: cor.marca }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <T v="rotulo" cor="#d4d4d8">
                  Plano {plano.nome}
                </T>
                <SeloAssinatura status={a.status} />
              </View>
              <T v="numeroGrande" cor={cor.textoInverso} style={{ fontSize: 30, lineHeight: 36 }}>
                {plano.preco ? brl(plano.preco * a.obras_ativas) : 'Sob consulta'}
                <T v="pequeno" cor="#a1a1aa">
                  {plano.preco ? ' /mês' : ''}
                </T>
              </T>
              <T v="legenda" cor="#a1a1aa">
                {a.obras_ativas} obras ativas × {plano.preco ? brl(plano.preco) : '-'} {plano.periodo}
              </T>
            </Cartao>

            {a.status === 'trial' && (
              <Cartao style={{ gap: esp.sm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T v="corpoForte">Período de teste</T>
                  <T v="numero">{diasTrial} dias restantes</T>
                </View>
                <Progresso valor={((14 - diasTrial) / 14) * 100} />
                <T v="legenda">Termina em {dataCurta(a.trial_fim)}. Nenhuma cobrança até lá.</T>
              </Cartao>
            )}
            {a.status === 'past_due' && (
              <Aviso tom="perigo" icone="alert-triangle" titulo="Pagamento em atraso">
                A última fatura não foi paga. No produto, o acesso continua por alguns dias antes de ficar somente leitura.
              </Aviso>
            )}
            {a.status === 'canceled' && (
              <Aviso tom="neutro" icone="x-circle" titulo="Assinatura cancelada">
                Os dados ficam disponíveis para consulta. Reative para voltar a registrar medições.
              </Aviso>
            )}

            <Cartao style={{ paddingVertical: esp.xs }}>
              <Pares
                itens={[
                  { rotulo: 'Próxima cobrança', valor: a.status === 'canceled' ? '-' : dataCurta(a.proxima_cobranca) },
                  { rotulo: 'Forma de pagamento', valor: a.forma_pagamento ?? 'Não cadastrada' },
                  { rotulo: 'Cobrança', valor: 'Por obra ativa' },
                ]}
              />
            </Cartao>
            <Botao titulo="Ver planos" icone="layers" variante="escuro" onPress={() => setPlanos(true)} />

            <Secao titulo="Faturas">
              <Cartao style={{ padding: 0, overflow: 'hidden' }}>
                {a.faturas.map((f, i) => (
                  <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md, padding: esp.lg, borderTopWidth: i ? 0.5 : 0, borderTopColor: cor.borda }}>
                    <View style={{ flex: 1 }}>
                      <T v="corpoForte" style={{ fontSize: 14 }}>
                        {f.numero}
                      </T>
                      <T v="legenda">
                        Emitida em {dataCurta(f.emitida_em)} · {f.obras_ativas} obras
                      </T>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <T v="numero" style={{ fontSize: 14 }}>
                        {brl(f.valor)}
                      </T>
                      {f.status === 'paga' ? <Selo tom="sucesso" icone="check">Paga</Selo> : f.status === 'falhou' ? <Selo tom="perigo" icone="x">Falhou</Selo> : <Selo tom="alerta" icone="clock">Em aberto</Selo>}
                    </View>
                  </View>
                ))}
              </Cartao>
            </Secao>

            <Secao titulo="Simular situação (demonstração)">
              <T v="pequeno">Veja como o app se comporta em cada situação da assinatura.</T>
              <Segmentado<StatusAssinatura>
                valor={a.status}
                aoMudar={(v) => estado.mutate([v])}
                opcoes={[
                  { valor: 'trial', rotulo: 'Teste' },
                  { valor: 'active', rotulo: 'Ativa' },
                  { valor: 'past_due', rotulo: 'Atraso' },
                  { valor: 'canceled', rotulo: 'Cancel.' },
                ]}
              />
            </Secao>

            <Folha aberta={planos} aoFechar={() => setPlanos(false)} titulo="Planos" descricao="Cobrança por obra ativa. 14 dias grátis em qualquer plano.">
              {PLANOS.map((p) => {
                const atual = p.id === a.plano
                return (
                  <View key={p.id} style={{ gap: esp.sm, padding: esp.lg, borderRadius: raio.lg, borderWidth: atual || p.destaque ? 1.5 : 1, borderColor: atual ? cor.escuro : p.destaque ? cor.marca : cor.borda }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <T v="titulo" style={{ fontSize: 18 }}>
                        {p.nome}
                      </T>
                      {atual ? <Selo tom="escuro">Plano atual</Selo> : p.destaque ? <Selo tom="marca">Mais escolhido</Selo> : null}
                    </View>
                    <T v="numero" style={{ fontSize: 20 }}>
                      {p.preco ? brl(p.preco) : 'Sob consulta'} <T v="legenda">{p.periodo}</T>
                    </T>
                    <T v="pequeno">{p.descricao}</T>
                    {p.recursos.map((r) => (
                      <T key={r} v="pequeno" cor={cor.texto}>
                        ✓ {r}
                      </T>
                    ))}
                    {!atual && p.id !== 'enterprise' && <Botao titulo={`Mudar para ${p.nome}`} variante="secundario" tamanho="sm" carregando={trocar.isPending} onPress={() => trocar.mutate([p.id as 'starter' | 'pro'])} />}
                    {p.id === 'enterprise' && <T v="legenda">Contato comercial (não disponível na demonstração).</T>}
                  </View>
                )
              })}
            </Folha>
          </>
        )}
      </Tela>
    </>
  )
}

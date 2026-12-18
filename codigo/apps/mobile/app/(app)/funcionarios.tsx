import * as React from 'react'
import { FlatList, View } from 'react-native'
import { Stack, router } from 'expo-router'
import { brl, dataCurta } from '@brain-master/demo'
import { useFuncionarios } from '@/data/hooks'
import { cor, esp, raio } from '@/constants/theme'
import { pode } from '@/lib/perfis'
import { Avatar, BotaoIcone, Busca, Carregando, Chips, ErroEstado, Selo, T, Tocavel, Vazio } from '@/components/ui'
import { Restrito, usePerfil } from '@/components/domain/acesso'

import { MODO_DEMONSTRACAO } from '@/data'
import { EquipeReal } from '@/components/domain/EquipeReal'

export default function Funcionarios() {
  return MODO_DEMONSTRACAO ? <FuncionariosDemo /> : <EquipeReal />
}

function FuncionariosDemo() {
  return (
    <Restrito area="funcionarios">
      <Lista />
    </Restrito>
  )
}

function Lista() {
  const perfil = usePerfil()
  const { data, isLoading, error, refetch } = useFuncionarios()
  const [busca, setBusca] = React.useState('')
  const [filtro, setFiltro] = React.useState<'ativos' | 'inativos' | 'todos'>('ativos')
  const lista = (data ?? [])
    .filter((f) => (filtro === 'todos' ? true : filtro === 'ativos' ? f.ativo : !f.ativo))
    .filter((f) => !busca || `${f.nome} ${f.funcao} ${f.obras.map((o) => o.nome).join(' ')}`.toLowerCase().includes(busca.toLowerCase()))
    .sort((a, b) => b.a_receber - a.a_receber)
  return (
    <>
      <Stack.Screen options={{ title: 'Funcionários', headerRight: pode(perfil, 'funcionarioNovo') ? () => <BotaoIcone icone="user-plus" rotulo="Novo funcionário" onPress={() => router.push('/funcionario/novo')} /> : undefined }} />
      <FlatList
        style={{ backgroundColor: cor.fundo }}
        contentContainerStyle={{ padding: esp.lg, paddingBottom: 60, gap: esp.sm }}
        data={isLoading || error ? [] : lista}
        keyExtractor={(f) => f.id}
        ListHeaderComponent={
          <View style={{ gap: esp.md, marginBottom: esp.sm }}>
            <Busca valor={busca} aoMudar={setBusca} placeholder="Buscar nome, função ou obra" />
            <Chips
              valor={filtro}
              aoMudar={setFiltro}
              opcoes={[
                { valor: 'ativos', rotulo: 'Ativos', contagem: (data ?? []).filter((f) => f.ativo).length },
                { valor: 'inativos', rotulo: 'Inativos', contagem: (data ?? []).filter((f) => !f.ativo).length },
                { valor: 'todos', rotulo: 'Todos', contagem: (data ?? []).length },
              ]}
            />
          </View>
        }
        renderItem={({ item: f }) => (
          <Tocavel onPress={() => router.push(`/funcionario/${f.id}`)} accessibilityRole="button" accessibilityLabel={`${f.nome}, ${f.funcao}`}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md, padding: esp.md + 2, borderRadius: raio.lg, backgroundColor: cor.superficie, borderWidth: 0.5, borderColor: cor.borda }}>
              <Avatar nome={f.nome} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <T v="corpoForte" numberOfLines={1} style={{ fontSize: 14 }}>
                  {f.nome}
                </T>
                <T v="legenda" numberOfLines={1}>
                  {f.funcao} · {f.obras.map((o) => o.nome).join(', ')}
                </T>
                <T v="legenda">{f.ultima_medicao ? `Última medição em ${dataCurta(f.ultima_medicao)}` : 'Sem medições'}</T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                {f.ativo ? (
                  <>
                    <T v="numero" style={{ fontSize: 14 }}>
                      {brl(f.a_receber)}
                    </T>
                    <T v="legenda">a receber</T>
                  </>
                ) : (
                  <Selo>Inativo</Selo>
                )}
              </View>
            </View>
          </Tocavel>
        )}
        ListEmptyComponent={isLoading ? <Carregando /> : error ? <ErroEstado erro={error} aoTentar={refetch} /> : <Vazio icone="users" titulo="Nenhum funcionário encontrado" />}
      />
    </>
  )
}

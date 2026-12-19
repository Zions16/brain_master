import { PessoalApi } from '@/components/domain/PessoalApi'
import { MODO_DEMONSTRACAO } from '@/data'
import { MedicoesApi } from '@/components/domain/MedicoesApi'
import * as React from 'react'
import { FlatList, RefreshControl, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { brl, type MedicaoView, type StatusMedicao } from '@brain-master/demo'
import { useMedicoes, useObras } from '@/data/hooks'
import { cor, esp, raio } from '@/constants/theme'
import { pode } from '@/lib/perfis'
import { useSessao } from '@/lib/sessao'
import { BotaoFlutuante, Busca, Cabecalho, Carregando, Chips, ErroEstado, Seletor, T, Vazio } from '@/components/ui'
import { MedicaoItem } from '@/components/domain/listas'
import { Restrito, usePerfil } from '@/components/domain/acesso'

type Filtro = 'todas' | StatusMedicao

export default function Medicoes() {
  const u = useSessao(s => s.usuario)
  if (!MODO_DEMONSTRACAO && u?.perfil === 'FUNCIONARIO') return <PessoalApi aba="medicoes" />
  return (
    <Restrito area="medicoes">
      {MODO_DEMONSTRACAO ? <ListaMedicoes /> : <MedicoesApi key={u?.empresa_id+':'+u?.id+':'+u?.perfil} />}
    </Restrito>
  )
}

function ListaMedicoes() {
  const perfil = usePerfil()
  const u = useSessao((s) => s.usuario)
  const insets = useSafeAreaInsets()
  const { data, isLoading, error, refetch, isRefetching } = useMedicoes(perfil === 'FUNCIONARIO' ? { funcionario_id: u?.id } : {})
  const { data: obras } = useObras(perfil !== 'FUNCIONARIO')
  const [filtro, setFiltro] = React.useState<Filtro>('todas')
  const [obra, setObra] = React.useState<string>('')
  const [busca, setBusca] = React.useState('')
  const base = (data ?? []).filter((m) => (!obra || m.obra_id === obra) && (!busca || `${m.funcionario_nome} ${m.servico_nome} ${m.numero}`.toLowerCase().includes(busca.toLowerCase())))
  const lista = base.filter((m) => filtro === 'todas' || m.status === filtro)
  const conta = (s: Filtro) => base.filter((m) => s === 'todas' || m.status === s).length
  const totalAprovado = lista.filter((m) => m.status === 'ativa').reduce((a, m) => a + m.valor_calculado, 0)

  const topo = (
    <View style={{ gap: esp.lg, paddingBottom: esp.md }}>
      <Cabecalho titulo={perfil === 'FUNCIONARIO' ? 'Minhas medições' : 'Medições'} subtitulo={perfil === 'FUNCIONARIO' ? 'O que você produziu e o status de cada registro' : 'Produção registrada em campo'} />
      {perfil !== 'FUNCIONARIO' && <Busca valor={busca} aoMudar={setBusca} placeholder="Buscar funcionário, serviço ou número" />}
      {perfil !== 'FUNCIONARIO' && (
        <Seletor titulo="Filtrar por obra" valor={obra} aoMudar={(v) => setObra(v === 'todas' ? '' : v)} placeholder="Todas as obras" opcoes={[{ valor: 'todas', rotulo: 'Todas as obras' }, ...(obras ?? []).map((o) => ({ valor: o.id, rotulo: o.nome }))]} />
      )}
      <Chips
        valor={filtro}
        aoMudar={setFiltro}
        opcoes={[
          { valor: 'todas', rotulo: 'Todas', contagem: conta('todas') },
          { valor: 'pendente_aprovacao', rotulo: 'Pendentes', contagem: conta('pendente_aprovacao') },
          { valor: 'ativa', rotulo: 'Aprovadas', contagem: conta('ativa') },
          { valor: 'corrigida', rotulo: 'Corrigidas', contagem: conta('corrigida') },
          { valor: 'cancelada', rotulo: 'Canceladas', contagem: conta('cancelada') },
        ]}
      />
      {!isLoading && !error && (
        <T v="legenda">
          {lista.length} {lista.length === 1 ? 'medição' : 'medições'} · {brl(totalAprovado)} aprovados nesta lista
        </T>
      )}
    </View>
  )

  return (
    <View style={{ flex: 1, backgroundColor: cor.fundo }}>
      <FlatList<MedicaoView>
        data={isLoading || error ? [] : lista}
        keyExtractor={(m) => m.id}
        ListHeaderComponent={topo}
        contentContainerStyle={{ paddingTop: insets.top + esp.md, paddingHorizontal: esp.lg, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={cor.marca} />}
        renderItem={({ item, index }) => (
          <View style={[{ backgroundColor: cor.superficie, borderLeftWidth: 1, borderRightWidth: 1, borderColor: cor.borda }, index === 0 && { borderTopWidth: 1, borderTopLeftRadius: raio.lg, borderTopRightRadius: raio.lg }, index === lista.length - 1 && { borderBottomWidth: 1, borderBottomLeftRadius: raio.lg, borderBottomRightRadius: raio.lg, overflow: 'hidden' }]}>
            <MedicaoItem m={item} primeiro={index === 0} mostrarFuncionario={perfil !== 'FUNCIONARIO'} />
          </View>
        )}
        ListEmptyComponent={isLoading ? <Carregando /> : error ? <ErroEstado erro={error} aoTentar={refetch} /> : <Vazio icone="clipboard" titulo="Nenhuma medição aqui" descricao="Ajuste os filtros para ver outras medições." />}
        initialNumToRender={14}
        windowSize={9}
      />
      {pode(perfil, 'medicaoNova') && <BotaoFlutuante titulo="Nova medição" icone="plus" onPress={() => router.push('/medicao/nova')} />}
    </View>
  )
}

import { MODO_DEMONSTRACAO } from '@/data'
import { useSessao } from '@/lib/sessao'
import { AvancoApi } from '@/components/domain/AvancoApi'
import * as React from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { useObras } from '@/data/hooks'
import { esp } from '@/constants/theme'
import { pode } from '@/lib/perfis'
import { BotaoIcone, Busca, Cabecalho, Carregando, Chips, ErroEstado, Tela, Vazio } from '@/components/ui'
import { ObraCartao } from '@/components/domain/listas'
import { Restrito, usePerfil } from '@/components/domain/acesso'

type Filtro = 'todas' | 'ativa' | 'pausada' | 'encerrada'

export default function Obras() {
  const u = useSessao((s) => s.usuario)
  return (
    <Restrito area="obras">
      {!MODO_DEMONSTRACAO ? <AvancoApi key={u?.empresa_id+':'+u?.id+':'+u?.perfil} /> : <ListaObras />}
    </Restrito>
  )
}

function ListaObras() {
  const perfil = usePerfil()
  const { data, isLoading, error, refetch } = useObras()
  const [filtro, setFiltro] = React.useState<Filtro>('todas')
  const [busca, setBusca] = React.useState('')
  const lista = (data ?? []).filter((o) => (filtro === 'todas' || o.status === filtro) && (!busca || `${o.nome} ${o.cliente} ${o.cidade} ${o.codigo}`.toLowerCase().includes(busca.toLowerCase())))
  const conta = (s: Filtro) => (data ?? []).filter((o) => s === 'todas' || o.status === s).length
  const ocultar = perfil === 'COMPRAS'
  return (
    <Tela abas>
      <Cabecalho
        voltar={perfil === 'FINANCEIRO'}
        titulo="Obras"
        subtitulo={perfil === 'ENGENHEIRO' ? 'Obras vinculadas a você' : ocultar ? 'Consulta sem valores de mão de obra' : 'Andamento, equipe e produção'}
        acoes={pode(perfil, 'obraNova') ? <BotaoIcone icone="plus" rotulo="Nova obra" onPress={() => router.push('/obra/nova')} /> : undefined}
      />
      <Busca valor={busca} aoMudar={setBusca} placeholder="Buscar por nome, cliente ou cidade" />
      <Chips
        valor={filtro}
        aoMudar={setFiltro}
        opcoes={[
          { valor: 'todas', rotulo: 'Todas', contagem: conta('todas') },
          { valor: 'ativa', rotulo: 'Em andamento', contagem: conta('ativa') },
          { valor: 'pausada', rotulo: 'Pausadas', contagem: conta('pausada') },
          { valor: 'encerrada', rotulo: 'Encerradas', contagem: conta('encerrada') },
        ]}
      />
      {isLoading ? (
        <Carregando />
      ) : error ? (
        <ErroEstado erro={error} aoTentar={refetch} />
      ) : lista.length === 0 ? (
        <Vazio icone="briefcase" titulo="Nenhuma obra encontrada" descricao="Ajuste a busca ou o filtro." />
      ) : (
        <View style={{ gap: esp.md }}>
          {lista.map((o) => (
            <ObraCartao key={o.id} o={o} ocultarValores={ocultar} />
          ))}
        </View>
      )}
    </Tela>
  )
}

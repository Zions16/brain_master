import * as React from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import Constants from 'expo-constants'
import { useQueryClient } from '@tanstack/react-query'
import { PERFIL_LABEL } from '@brain-master/demo'
import { useEmpresa, useRepoMutation } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { MENU_POR_PERFIL } from '@/lib/perfis'
import { useSessao } from '@/lib/sessao'
import { Avatar, Botao, Cabecalho, Cartao, Folha, ItemLista, Selo, T, Tela, Tocavel } from '@/components/ui'
import { TrocarPerfilFolha } from '@/components/domain/perfil'
import { MODO_DEMONSTRACAO, autenticacao } from '@/data'

export default function Mais() {
  const u = useSessao((s) => s.usuario)
  const sair = useSessao((s) => s.sair)
  const qc = useQueryClient()
  const { data: empresa } = useEmpresa()
  const [trocar, setTrocar] = React.useState(false)
  const [restaurar, setRestaurar] = React.useState(false)
  const restaurarDemo = useRepoMutation('restaurarDemo', { sucesso: 'Dados da demonstração restaurados', onSuccess: () => setRestaurar(false) })
  if (!u) return null
  const grupos = MENU_POR_PERFIL[u.perfil]

  return (
    <Tela abas>
      <Cabecalho titulo="Mais" />
      <Tocavel onPress={() => router.push('/perfil')} accessibilityRole="button" accessibilityLabel="Meu perfil">
        <Cartao style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md }}>
          <Avatar nome={u.nome} tamanho={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="subtitulo" numberOfLines={1}>
              {u.nome}
            </T>
            <T v="pequeno" numberOfLines={1}>
              {empresa?.nome}
            </T>
            <Selo tom="marca">{PERFIL_LABEL[u.perfil]}</Selo>
          </View>
        </Cartao>
      </Tocavel>

      {grupos.map((g) => (
        <View key={g.titulo} style={{ gap: esp.sm }}>
          <T v="rotulo" style={{ marginLeft: esp.xs }}>
            {g.titulo}
          </T>
          <Cartao style={{ padding: 0, overflow: 'hidden' }}>
            {g.itens.map((i, n) => (
              <ItemLista key={i.rota} primeiro={n === 0} icone={i.icone} titulo={i.titulo} descricao={i.descricao} destaque={i.fase2} onPress={() => router.push(i.rota as never)} direita={i.fase2 ? <Selo tom="marca">Fase 2</Selo> : undefined} />
            ))}
          </Cartao>
        </View>
      ))}

      {MODO_DEMONSTRACAO && (
      <View style={{ gap: esp.sm }}>
        <T v="rotulo" style={{ marginLeft: esp.xs }}>
          Demonstração
        </T>
        <Cartao style={{ padding: 0, overflow: 'hidden' }}>
          <ItemLista primeiro icone="repeat" titulo="Trocar de perfil" descricao="Veja o app como gestor, engenheiro, funcionário, financeiro ou compras" onPress={() => setTrocar(true)} />
          <ItemLista icone="rotate-ccw" titulo="Restaurar dados da demo" descricao="Volta obras, medições e pagamentos ao estado inicial" onPress={() => setRestaurar(true)} />
        </Cartao>
      </View>
      )}

      <Botao
        titulo="Sair"
        icone="log-out"
        variante="secundario"
        onPress={async () => {
          qc.clear()
          // modo api: revoga a sessão na API e apaga o refresh do aparelho
          if (autenticacao) await autenticacao.sair()
          else sair()
          router.replace('/login')
        }}
      />
      <T v="legenda" style={{ textAlign: 'center' }} cor={cor.textoTerc}>
        Brain Master {Constants.expoConfig?.version}{MODO_DEMONSTRACAO ? ' · versão de demonstração com dados fictícios' : ''}
      </T>

      <TrocarPerfilFolha aberta={trocar} aoFechar={() => setTrocar(false)} />
      <Folha
        aberta={restaurar}
        aoFechar={() => setRestaurar(false)}
        titulo="Restaurar dados da demo?"
        descricao="Tudo o que foi aprovado, corrigido, fechado ou pago nesta demonstração volta ao estado inicial. Só afeta este aparelho."
        rodape={
          <>
            <Botao titulo="Voltar" variante="secundario" onPress={() => setRestaurar(false)} style={{ flex: 1 }} />
            <Botao titulo="Restaurar" variante="escuro" carregando={restaurarDemo.isPending} onPress={() => restaurarDemo.mutate([])} style={{ flex: 1.3 }} />
          </>
        }
      />
    </Tela>
  )
}

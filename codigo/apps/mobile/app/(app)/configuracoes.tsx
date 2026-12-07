import * as React from 'react'
import { Switch, View } from 'react-native'
import { Stack } from 'expo-router'
import Constants from 'expo-constants'
import { cor, esp } from '@/constants/theme'
import { useSessao } from '@/lib/sessao'
import { toque } from '@/lib/toast'
import { Aviso, Cartao, Pares, Secao, T, Tela } from '@/components/ui'

function Opcao({ titulo, descricao, valor, aoMudar, primeiro }: { titulo: string; descricao: string; valor: boolean; aoMudar: (v: boolean) => void; primeiro?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md, paddingVertical: esp.md, borderTopWidth: primeiro ? 0 : 0.5, borderTopColor: cor.borda }}>
      <View style={{ flex: 1 }}>
        <T v="corpoForte" style={{ fontSize: 14 }}>
          {titulo}
        </T>
        <T v="legenda">{descricao}</T>
      </View>
      <Switch
        value={valor}
        onValueChange={(v) => {
          toque()
          aoMudar(v)
        }}
        trackColor={{ true: cor.marca, false: cor.bordaForte }}
        thumbColor="#ffffff"
        accessibilityLabel={titulo}
      />
    </View>
  )
}

export default function Configuracoes() {
  const perfil = useSessao((s) => s.usuario?.perfil)
  const [n, setN] = React.useState({ aprovacoes: true, pagamentos: true, prazos: perfil === 'GESTOR', resumo: false })
  return (
    <>
      <Stack.Screen options={{ title: 'Configurações' }} />
      <Tela>
        <Secao titulo="Notificações">
          <Cartao style={{ paddingVertical: esp.xs }}>
            <Opcao primeiro titulo={perfil === 'ENGENHEIRO' ? 'Decisões do gestor' : 'Medições para aprovar'} descricao="Aviso quando houver novidade nas aprovações" valor={n.aprovacoes} aoMudar={(v) => setN({ ...n, aprovacoes: v })} />
            <Opcao titulo="Pagamentos" descricao="Fechamentos gerados e pagamentos realizados" valor={n.pagamentos} aoMudar={(v) => setN({ ...n, pagamentos: v })} />
            {perfil === 'GESTOR' && <Opcao titulo="Prazos das obras" descricao="Obras com prazo apertado ou paradas" valor={n.prazos} aoMudar={(v) => setN({ ...n, prazos: v })} />}
            <Opcao titulo="Resumo semanal" descricao="Produção e custos da semana, toda segunda" valor={n.resumo} aoMudar={(v) => setN({ ...n, resumo: v })} />
          </Cartao>
          <T v="legenda">Preferências locais desta demonstração. Notificações push chegam com a integração real.</T>
        </Secao>
        <Secao titulo="Sobre">
          <Cartao style={{ paddingVertical: esp.xs }}>
            <Pares
              itens={[
                { rotulo: 'Versão do app', valor: Constants.expoConfig?.version ?? '-' },
                { rotulo: 'Modo', valor: 'Demonstração' },
                { rotulo: 'Dados', valor: 'Fictícios, guardados só neste aparelho' },
              ]}
            />
          </Cartao>
        </Secao>
        <Aviso tom="info" icone="lock" titulo="Privacidade">
          Nesta versão o app não se conecta a nenhum servidor. Nada do que você faz aqui sai do aparelho.
        </Aviso>
      </Tela>
    </>
  )
}

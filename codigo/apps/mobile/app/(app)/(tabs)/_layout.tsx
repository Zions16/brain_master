import * as React from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Tabs } from 'expo-router'
import { Feather } from '@expo/vector-icons'
import { cor, fonte } from '@/constants/theme'
import { ABAS, ABAS_POR_PERFIL, type Aba } from '@/lib/perfis'
import { useSessao } from '@/lib/sessao'
import { usePendencias } from '@/data/hooks'
import { toque } from '@/lib/toast'

const TODAS: Aba[] = ['inicio', 'obras', 'medicoes', 'aprovacoes', 'financeiro', 'pagamentos', 'materiais', 'mais']

export default function LayoutAbas() {
  const perfil = useSessao((s) => s.usuario?.perfil) ?? 'GESTOR'
  const visiveis = ABAS_POR_PERFIL[perfil]
  const { data: pend } = usePendencias()
  const insets = useSafeAreaInsets()
  return (
    <Tabs
      screenListeners={{ tabPress: () => toque() }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: cor.texto,
        tabBarInactiveTintColor: cor.textoTerc,
        tabBarLabelStyle: { fontFamily: fonte.semi, fontSize: 11, marginTop: 2 },
        tabBarStyle: { backgroundColor: cor.superficie, borderTopColor: cor.borda, height: 62 + insets.bottom, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 8) },
        sceneStyle: { backgroundColor: cor.fundo },
      }}
    >
      {TODAS.map((aba) => (
        <Tabs.Screen
          key={aba}
          name={aba}
          options={{
            title: ABAS[aba].titulo,
            // abas fora do perfil saem da barra, mas seguem acessíveis pelo menu "Mais"
            href: visiveis.includes(aba) ? undefined : null,
            tabBarBadge: aba === 'aprovacoes' && pend?.aprovacoes ? pend.aprovacoes : undefined,
            tabBarBadgeStyle: { backgroundColor: cor.marca, color: cor.tinta, fontFamily: fonte.semi, fontSize: 11 },
            tabBarIcon: ({ focused }) => (
              <View style={{ width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? cor.marcaSuave : 'transparent' }}>
                <Feather name={ABAS[aba].icone} size={20} color={focused ? '#9a3412' : cor.textoTerc} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  )
}

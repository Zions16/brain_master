import * as React from 'react'
import { View } from 'react-native'
import { Stack, router, useSegments } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { useFonts, DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans'
import { Syne_600SemiBold, Syne_700Bold } from '@expo-google-fonts/syne'
import { prepararDadosDemo } from '@/data'
import { useSessao } from '@/lib/sessao'
import { ToastHost } from '@/components/ui'
import { cor } from '@/constants/theme'

SplashScreen.preventAutoHideAsync().catch(() => {})

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000 } } })

export default function RootLayout() {
  const [fontes, erroFontes] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, Syne_600SemiBold, Syne_700Bold })
  const [dadosProntos, setDadosProntos] = React.useState(false)
  const hidratado = useSessao((s) => s.hidratado)

  React.useEffect(() => {
    prepararDadosDemo().finally(() => setDadosProntos(true))
  }, [])

  // se as fontes falharem, o app abre com a fonte do sistema em vez de travar na abertura
  const pronto = (fontes || !!erroFontes) && dadosProntos && hidratado

  React.useEffect(() => {
    if (pronto) SplashScreen.hideAsync().catch(() => {})
  }, [pronto])

  if (!pronto) return <View style={{ flex: 1, backgroundColor: cor.escuroProfundo }} />

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" />
          <GuardaSessao />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cor.fundo } }}>
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(app)" />
          </Stack>
          <ToastHost />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

/** Sem sessão de demonstração → tela de acesso; com sessão → app. */
function GuardaSessao() {
  const usuario = useSessao((s) => s.usuario)
  const segmentos = useSegments()
  React.useEffect(() => {
    const noAcesso = segmentos[0] === '(auth)'
    if (!usuario && !noAcesso) router.replace('/login')
    else if (usuario && noAcesso) router.replace('/inicio')
  }, [usuario, segmentos])
  return null
}

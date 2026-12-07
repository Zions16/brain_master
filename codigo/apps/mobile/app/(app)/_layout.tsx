import { Stack } from 'expo-router'
import { cor, fonte } from '@/constants/theme'

export default function LayoutApp() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: cor.fundo },
        headerTintColor: cor.texto,
        headerTitleStyle: { fontFamily: fonte.semi, fontSize: 17 },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: cor.fundo },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="medicao/nova" options={{ title: 'Nova medição', presentation: 'modal' }} />
      <Stack.Screen name="obra/nova" options={{ title: 'Nova obra', presentation: 'modal' }} />
      <Stack.Screen name="funcionario/novo" options={{ title: 'Novo funcionário', presentation: 'modal' }} />
    </Stack>
  )
}

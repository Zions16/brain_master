import { Stack } from 'expo-router'
import { cor } from '@/constants/theme'

export default function LayoutAcesso() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cor.superficie } }} />
}

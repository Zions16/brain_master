import * as React from 'react'
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Feather } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { cor, esp, fonte } from '@/constants/theme'
import { T } from './base'

/**
 * Tela rolável com "puxar para atualizar".
 * `abas`: tela de aba (sem cabeçalho nativo) — respeita a área segura do topo.
 */
export function Tela({
  children,
  abas,
  rodape,
  style,
  semRolagem,
  aoAtualizar,
}: {
  children: React.ReactNode
  abas?: boolean
  rodape?: React.ReactNode
  style?: StyleProp<ViewStyle>
  semRolagem?: boolean
  aoAtualizar?: () => Promise<unknown>
}) {
  const insets = useSafeAreaInsets()
  const qc = useQueryClient()
  const [atualizando, setAtualizando] = React.useState(false)
  const atualizar = async () => {
    setAtualizando(true)
    try {
      await (aoAtualizar ? aoAtualizar() : qc.invalidateQueries())
    } finally {
      setAtualizando(false)
    }
  }
  const pad = { paddingTop: abas ? insets.top + esp.md : esp.lg, paddingBottom: (rodape ? 120 : esp.xxxl) + (abas ? 0 : insets.bottom) }
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'android' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: cor.fundo }}>
      {semRolagem ? (
        <View style={[st.conteudo, pad, { flex: 1 }, style]}>{children}</View>
      ) : (
        <ScrollView
          contentContainerStyle={[st.conteudo, pad, style]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          refreshControl={<RefreshControl refreshing={atualizando} onRefresh={atualizar} tintColor={cor.marca} colors={[cor.marca]} />}
        >
          {children}
        </ScrollView>
      )}
      {rodape}
    </KeyboardAvoidingView>
  )
}

/** Cabeçalho grande das telas de aba. */
export function Cabecalho({ titulo, subtitulo, acoes, sobretitulo, voltar }: { titulo: string; subtitulo?: string; acoes?: React.ReactNode; sobretitulo?: string; voltar?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: esp.md, marginBottom: esp.xs }}>
      {voltar && router.canGoBack() && (
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={8} style={{ width: 36, height: 36, marginLeft: -esp.sm, marginTop: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="arrow-left" size={22} color={cor.texto} />
        </Pressable>
      )}
      <View style={{ flex: 1 }}>
        {!!sobretitulo && (
          <T v="rotulo" cor={cor.marcaTexto} style={{ marginBottom: 2 }}>
            {sobretitulo}
          </T>
        )}
        <T v="display" accessibilityRole="header">
          {titulo}
        </T>
        {!!subtitulo && (
          <T v="pequeno" style={{ marginTop: 4 }}>
            {subtitulo}
          </T>
        )}
      </View>
      {acoes && <View style={{ flexDirection: 'row', gap: 2, marginRight: -esp.sm }}>{acoes}</View>}
    </View>
  )
}

/** Título de seção com ação opcional ("Ver todas"). */
export function Secao({ titulo, acao, aoAcionar, children, style }: { titulo: string; acao?: string; aoAcionar?: () => void; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: esp.md }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 }}>
        <T v="subtitulo" accessibilityRole="header">
          {titulo}
        </T>
        {acao && aoAcionar && (
          <Pressable onPress={aoAcionar} hitSlop={10} accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <T v="corpoForte" cor={cor.marcaTexto} style={{ fontSize: 14, fontFamily: fonte.semi }}>
              {acao}
            </T>
            <Feather name="chevron-right" size={16} color={cor.marcaTexto} />
          </Pressable>
        )}
      </View>
      {children}
    </View>
  )
}

/** Barra fixa no rodapé com a ação principal de formulários. */
export function BarraAcao({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets()
  return <View style={[st.barra, { paddingBottom: insets.bottom + esp.md }]}>{children}</View>
}

const st = StyleSheet.create({
  conteudo: { paddingHorizontal: esp.lg, gap: esp.xl },
  barra: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: esp.md,
    paddingHorizontal: esp.lg,
    paddingTop: esp.md,
    backgroundColor: cor.superficie,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: cor.borda,
  },
})

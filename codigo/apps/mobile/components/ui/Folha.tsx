// Folha inferior (bottom sheet) para formulários curtos, escolhas e confirmações.
import * as React from 'react'
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { cor, esp, raio } from '@/constants/theme'
import { T } from './base'
import { BotaoIcone } from './Botao'

export function Folha({
  aberta,
  aoFechar,
  titulo,
  descricao,
  children,
  rodape,
}: {
  aberta: boolean
  aoFechar: () => void
  titulo: string
  descricao?: string
  children?: React.ReactNode
  rodape?: React.ReactNode
}) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={aberta} transparent animationType="slide" onRequestClose={aoFechar} statusBarTranslucent>
      {/* edge-to-edge: o Android não redimensiona o modal, então o padding vale nas duas plataformas */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable style={st.fundo} onPress={aoFechar} accessibilityLabel="Fechar" />
        <View style={[st.folha, { paddingBottom: insets.bottom + esp.md }]}>
          <View style={st.alca} />
          <View style={st.cabecalho}>
            <View style={{ flex: 1 }}>
              <T v="titulo" style={{ fontSize: 18 }} accessibilityRole="header">
                {titulo}
              </T>
              {!!descricao && <T v="pequeno" style={{ marginTop: 2 }}>{descricao}</T>}
            </View>
            <BotaoIcone icone="x" rotulo="Fechar" onPress={aoFechar} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: esp.xl, paddingBottom: esp.lg, gap: esp.lg }}>
            {children}
          </ScrollView>
          {rodape && <View style={st.rodape}>{rodape}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const st = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(9,9,11,0.45)' },
  folha: { backgroundColor: cor.superficie, borderTopLeftRadius: raio.xl + 4, borderTopRightRadius: raio.xl + 4, maxHeight: '88%' },
  alca: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: cor.bordaForte, marginTop: esp.sm },
  cabecalho: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: esp.xl, paddingRight: esp.sm, paddingTop: esp.md, paddingBottom: esp.md },
  rodape: { flexDirection: 'row', gap: esp.md, paddingHorizontal: esp.xl, paddingTop: esp.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cor.borda },
})

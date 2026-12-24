import * as React from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { cor, esp, fonte, raio } from '@/constants/theme'
import type { Icone } from '@/lib/perfis'
import { toque } from '@/lib/toast'

type Variante = 'primario' | 'escuro' | 'secundario' | 'fantasma' | 'perigo' | 'sucesso'

const ESTILO: Record<Variante, { fundo: string; texto: string; borda?: string; pressionado: string }> = {
  primario: { fundo: cor.marca, texto: cor.tinta, pressionado: cor.marcaForte },
  escuro: { fundo: cor.escuro, texto: cor.textoInverso, pressionado: '#27272a' },
  secundario: { fundo: cor.superficie, texto: cor.texto, borda: cor.bordaForte, pressionado: cor.superficieAlt },
  fantasma: { fundo: 'transparent', texto: cor.texto, pressionado: cor.superficieAlt },
  perigo: { fundo: cor.perigo, texto: '#ffffff', pressionado: '#991b1b' },
  sucesso: { fundo: cor.sucesso, texto: '#ffffff', pressionado: '#065f46' },
}

export function Botao({
  titulo,
  onPress,
  variante = 'primario',
  icone,
  carregando,
  desabilitado,
  tamanho = 'md',
  largo,
  style,
  acessibilidade,
}: {
  titulo: string
  onPress?: () => void
  variante?: Variante
  icone?: Icone
  carregando?: boolean
  desabilitado?: boolean
  tamanho?: 'sm' | 'md' | 'lg'
  largo?: boolean
  style?: StyleProp<ViewStyle>
  acessibilidade?: string
}) {
  const e = ESTILO[variante]
  const inativo = desabilitado || carregando
  const altura = tamanho === 'sm' ? 36 : tamanho === 'lg' ? 52 : 46
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={acessibilidade ?? titulo}
      accessibilityState={{ disabled: !!inativo, busy: !!carregando }}
      disabled={inativo}
      onPress={() => {
        toque()
        onPress?.()
      }}
      style={({ pressed }) => [
        st.base,
        { height: altura, backgroundColor: pressed ? e.pressionado : e.fundo, paddingHorizontal: tamanho === 'sm' ? esp.md : esp.lg },
        e.borda && { borderWidth: 1, borderColor: e.borda },
        largo && { alignSelf: 'stretch' },
        inativo && { opacity: 0.5 },
        pressed && { transform: [{ scale: 0.97 }] },
        style,
      ]}
    >
      {carregando ? (
        <ActivityIndicator color={e.texto} size="small" />
      ) : (
        <View style={st.conteudo}>
          {icone && <Feather name={icone} size={tamanho === 'sm' ? 15 : 17} color={e.texto} />}
          <Text numberOfLines={1} style={[st.texto, { color: e.texto, fontSize: tamanho === 'sm' ? 13 : 15 }]}>
            {titulo}
          </Text>
        </View>
      )}
    </Pressable>
  )
}

/** Botão só com ícone (cabeçalhos). Área de toque mínima de 44 pt. */
export function BotaoIcone({ icone, onPress, rotulo, ponto, claro }: { icone: Icone; onPress: () => void; rotulo: string; ponto?: boolean; claro?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        toque()
        onPress()
      }}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      hitSlop={6}
      style={({ pressed }) => [st.icone, claro && { backgroundColor: 'rgba(255,255,255,0.08)' }, pressed && { opacity: 0.7, transform: [{ scale: 0.95 }] }]}
    >
      <Feather name={icone} size={20} color={claro ? cor.textoInverso : cor.texto} />
      {ponto && <View style={st.ponto} />}
    </Pressable>
  )
}

/** Botão flutuante de ação principal (ex.: nova medição). */
export function BotaoFlutuante({ titulo, icone, onPress }: { titulo: string; icone: Icone; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        toque()
        onPress()
      }}
      accessibilityRole="button"
      accessibilityLabel={titulo}
      style={({ pressed }) => [st.fab, pressed && { transform: [{ scale: 0.96 }], backgroundColor: cor.marcaForte }]}
    >
      <Feather name={icone} size={20} color={cor.tinta} />
      <Text style={[st.texto, { color: cor.tinta }]}>{titulo}</Text>
    </Pressable>
  )
}

const st = StyleSheet.create({
  base: { borderRadius: raio.md, alignItems: 'center', justifyContent: 'center' },
  conteudo: { flexDirection: 'row', alignItems: 'center', gap: esp.sm },
  texto: { fontFamily: fonte.semi },
  icone: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  ponto: { position: 'absolute', top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: cor.marca, borderWidth: 2, borderColor: cor.superficie },
  fab: {
    position: 'absolute',
    right: esp.lg,
    bottom: esp.lg,
    height: 52,
    borderRadius: 26,
    paddingHorizontal: esp.xl,
    backgroundColor: cor.marca,
    flexDirection: 'row',
    alignItems: 'center',
    gap: esp.sm,
    shadowColor: '#7c2d12',
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
})

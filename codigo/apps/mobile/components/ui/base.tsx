import * as React from 'react'
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewProps,
  type ViewStyle,
} from 'react-native'
import { Feather } from '@expo/vector-icons'
import { cor, esp, fonte, raio, sombra } from '@/constants/theme'
import type { Icone } from '@/lib/perfis'

// ── Texto ────────────────────────────────────────────────────────────────────

type Variante = 'display' | 'titulo' | 'subtitulo' | 'corpo' | 'corpoForte' | 'pequeno' | 'legenda' | 'rotulo' | 'numero' | 'numeroGrande'

const VARIANTES: Record<Variante, TextStyle> = {
  display: { fontFamily: fonte.titulo, fontSize: 28, lineHeight: 34, color: cor.texto, letterSpacing: -0.4 },
  titulo: { fontFamily: fonte.titulo, fontSize: 20, lineHeight: 26, color: cor.texto, letterSpacing: -0.2 },
  subtitulo: { fontFamily: fonte.semi, fontSize: 16, lineHeight: 22, color: cor.texto },
  corpo: { fontFamily: fonte.regular, fontSize: 15, lineHeight: 22, color: cor.texto },
  corpoForte: { fontFamily: fonte.semi, fontSize: 15, lineHeight: 22, color: cor.texto },
  pequeno: { fontFamily: fonte.regular, fontSize: 13, lineHeight: 18, color: cor.textoSec },
  legenda: { fontFamily: fonte.media, fontSize: 12, lineHeight: 16, color: cor.textoTerc },
  rotulo: { fontFamily: fonte.semi, fontSize: 12, lineHeight: 16, color: cor.textoSec, letterSpacing: 0.4, textTransform: 'uppercase' },
  numero: { fontFamily: fonte.semi, fontSize: 15, lineHeight: 20, color: cor.texto, fontVariant: ['tabular-nums'] },
  numeroGrande: { fontFamily: fonte.negrito, fontSize: 24, lineHeight: 30, color: cor.texto, fontVariant: ['tabular-nums'], letterSpacing: -0.3 },
}

export function T({ v = 'corpo', style, cor: c, ...p }: TextProps & { v?: Variante; cor?: string }) {
  return <Text {...p} style={[VARIANTES[v], c ? { color: c } : null, style]} />
}

// ── Superfícies ──────────────────────────────────────────────────────────────

export function Cartao({ style, escuro, ...p }: ViewProps & { escuro?: boolean }) {
  return <View {...p} style={[s.cartao, escuro && s.cartaoEscuro, style]} />
}

/** Área tocável com retorno visual (escala) para cartões e linhas. */
export function Tocavel({ style, children, ...p }: PressableProps & { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  return (
    <Pressable {...p} style={({ pressed }) => [style, pressed && { opacity: 0.92, transform: [{ scale: 0.985 }] }]}>
      {children}
    </Pressable>
  )
}

export function Linha({ style, ...p }: ViewProps) {
  return <View {...p} style={[{ flexDirection: 'row', alignItems: 'center' }, style]} />
}

export function Divisor({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: cor.borda }, style]} />
}

export function Espaco({ h = esp.md }: { h?: number }) {
  return <View style={{ height: h }} />
}

// ── Linha de lista (menu, listas simples) ────────────────────────────────────

export function ItemLista({
  titulo,
  descricao,
  icone,
  direita,
  onPress,
  seta = !!onPress,
  destaque,
  primeiro,
}: {
  titulo: string
  descricao?: string
  icone?: Icone
  direita?: React.ReactNode
  onPress?: () => void
  seta?: boolean
  destaque?: boolean
  primeiro?: boolean
}) {
  const conteudo = (
    <View style={[s.item, !primeiro && s.itemBorda]}>
      {icone && (
        <View style={[s.itemIcone, destaque && { backgroundColor: cor.marcaSuave }]}>
          <Feather name={icone} size={18} color={destaque ? cor.marcaTexto : cor.textoSec} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="corpoForte" numberOfLines={1}>
          {titulo}
        </T>
        {!!descricao && (
          <T v="pequeno" numberOfLines={2}>
            {descricao}
          </T>
        )}
      </View>
      {direita}
      {seta && <Feather name="chevron-right" size={18} color={cor.textoTerc} style={{ marginLeft: esp.sm }} />}
    </View>
  )
  if (!onPress) return conteudo
  return (
    <Pressable onPress={onPress} accessibilityRole="button" android_ripple={{ color: cor.superficieAlt }} style={({ pressed }) => pressed && { backgroundColor: cor.superficieAlt }}>
      {conteudo}
    </Pressable>
  )
}

const s = StyleSheet.create({
  cartao: {
    backgroundColor: cor.superficie,
    borderRadius: raio.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cor.borda,
    padding: esp.lg,
    ...sombra.cartao,
  },
  cartaoEscuro: { backgroundColor: cor.escuro, borderColor: cor.escuro },
  item: { flexDirection: 'row', alignItems: 'center', gap: esp.md, paddingHorizontal: esp.lg, paddingVertical: 14, minHeight: 56 },
  itemBorda: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cor.borda },
  itemIcone: { width: 36, height: 36, borderRadius: raio.sm + 2, backgroundColor: cor.superficieAlt, alignItems: 'center', justifyContent: 'center' },
})

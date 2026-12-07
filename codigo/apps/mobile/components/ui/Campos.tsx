import * as React from 'react'
import { Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { cor, esp, fonte, raio } from '@/constants/theme'
import { toque } from '@/lib/toast'
import { T } from './base'
import { Folha } from './Folha'

// ── Campo com rótulo, dica e erro ────────────────────────────────────────────

export function Campo({ rotulo, dica, erro, obrigatorio, children }: { rotulo: string; dica?: string; erro?: string; obrigatorio?: boolean; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <T v="corpoForte" style={{ fontSize: 14 }}>
        {rotulo}
        {obrigatorio && <T cor={cor.marcaTexto}> *</T>}
      </T>
      {children}
      {erro ? (
        <T v="pequeno" cor={cor.perigo} accessibilityLiveRegion="polite">
          {erro}
        </T>
      ) : dica ? (
        <T v="legenda">{dica}</T>
      ) : null}
    </View>
  )
}

export const Entrada = React.forwardRef<TextInputInstance, TextInputProps & { erro?: boolean; sufixo?: string; prefixo?: string }>(function Entrada(
  { erro, sufixo, prefixo, style, multiline, ...p },
  ref,
) {
  const [foco, setFoco] = React.useState(false)
  return (
    <View style={[st.entrada, multiline && { height: undefined, minHeight: 96, alignItems: 'flex-start', paddingVertical: esp.md }, foco && st.foco, erro && st.erro]}>
      {prefixo && <T v="corpo" cor={cor.textoTerc}>{prefixo}</T>}
      <TextInput
        ref={ref}
        placeholderTextColor={cor.textoTerc}
        multiline={multiline}
        {...p}
        onFocus={(e) => {
          setFoco(true)
          p.onFocus?.(e)
        }}
        onBlur={(e) => {
          setFoco(false)
          p.onBlur?.(e)
        }}
        style={[st.texto, multiline && { textAlignVertical: 'top' }, style]}
      />
      {sufixo && <T v="corpo" cor={cor.textoTerc}>{sufixo}</T>}
    </View>
  )
})

// ── Seletor em folha inferior ────────────────────────────────────────────────

export interface Opcao<V extends string = string> {
  valor: V
  rotulo: string
  descricao?: string
  desabilitada?: boolean
}

export function Seletor<V extends string>({
  valor,
  opcoes,
  aoMudar,
  placeholder = 'Selecione',
  titulo,
  erro,
  desabilitado,
}: {
  valor: V | '' | undefined
  opcoes: Opcao<V>[]
  aoMudar: (v: V) => void
  placeholder?: string
  titulo: string
  erro?: boolean
  desabilitado?: boolean
}) {
  const [aberto, setAberto] = React.useState(false)
  const atual = opcoes.find((o) => o.valor === valor)
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${titulo}: ${atual?.rotulo ?? placeholder}`}
        disabled={desabilitado}
        onPress={() => {
          toque()
          setAberto(true)
        }}
        style={[st.entrada, erro && st.erro, desabilitado && { opacity: 0.5 }]}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="corpo" numberOfLines={1} cor={atual ? cor.texto : cor.textoTerc}>
            {atual?.rotulo ?? placeholder}
          </T>
        </View>
        <Feather name="chevron-down" size={18} color={cor.textoTerc} />
      </Pressable>
      <Folha aberta={aberto} aoFechar={() => setAberto(false)} titulo={titulo}>
        <View style={{ marginHorizontal: -esp.xl }}>
          {opcoes.length === 0 && <T v="pequeno" style={{ paddingHorizontal: esp.xl }}>Nenhuma opção disponível.</T>}
          {opcoes.map((o) => {
            const sel = o.valor === valor
            return (
              <Pressable
                key={o.valor}
                disabled={o.desabilitada}
                accessibilityRole="radio"
                accessibilityState={{ selected: sel, disabled: o.desabilitada }}
                onPress={() => {
                  toque()
                  aoMudar(o.valor)
                  setAberto(false)
                }}
                style={({ pressed }) => [st.opcao, pressed && { backgroundColor: cor.superficieAlt }, o.desabilitada && { opacity: 0.45 }]}
              >
                <View style={{ flex: 1 }}>
                  <T v={sel ? 'corpoForte' : 'corpo'}>{o.rotulo}</T>
                  {!!o.descricao && <T v="pequeno">{o.descricao}</T>}
                </View>
                {sel && <Feather name="check" size={20} color={cor.marcaTexto} />}
              </Pressable>
            )
          })}
        </View>
      </Folha>
    </>
  )
}

// ── Controle segmentado ──────────────────────────────────────────────────────

export function Segmentado<V extends string>({ valor, opcoes, aoMudar, escuro }: { valor: V; opcoes: Array<{ valor: V; rotulo: string; contagem?: number }>; aoMudar: (v: V) => void; escuro?: boolean }) {
  return (
    <View style={[st.seg, escuro && { backgroundColor: 'rgba(255,255,255,0.08)' }]} accessibilityRole="tablist">
      {opcoes.map((o) => {
        const sel = o.valor === valor
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="tab"
            accessibilityState={{ selected: sel }}
            onPress={() => {
              if (!sel) toque()
              aoMudar(o.valor)
            }}
            style={[st.segItem, sel && (escuro ? { backgroundColor: cor.marca } : st.segSel)]}
          >
            <T v="corpoForte" numberOfLines={1} style={{ fontSize: 13 }} cor={escuro ? (sel ? cor.tinta : '#d4d4d8') : sel ? cor.texto : cor.textoSec}>
              {o.rotulo}
              {o.contagem !== undefined && ` ${o.contagem}`}
            </T>
          </Pressable>
        )
      })}
    </View>
  )
}

// ── Chips de filtro (rolagem horizontal) ─────────────────────────────────────

export function Chips<V extends string>({ valor, opcoes, aoMudar }: { valor: V; opcoes: Array<{ valor: V; rotulo: string; contagem?: number }>; aoMudar: (v: V) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: esp.sm, paddingHorizontal: esp.lg }} style={{ marginHorizontal: -esp.lg, flexGrow: 0 }}>
      {opcoes.map((o) => {
        const sel = o.valor === valor
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="button"
            accessibilityState={{ selected: sel }}
            onPress={() => {
              if (!sel) toque()
              aoMudar(o.valor)
            }}
            style={[st.chip, sel && st.chipSel]}
          >
            <T v="corpoForte" style={{ fontSize: 13 }} cor={sel ? cor.textoInverso : cor.texto}>
              {o.rotulo}
            </T>
            {o.contagem !== undefined && (
              <View style={[st.chipNum, sel && { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
                <T v="legenda" cor={sel ? cor.textoInverso : cor.textoSec} style={{ fontVariant: ['tabular-nums'] }}>
                  {o.contagem}
                </T>
              </View>
            )}
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

// ── Busca ────────────────────────────────────────────────────────────────────

export function Busca({ valor, aoMudar, placeholder }: { valor: string; aoMudar: (v: string) => void; placeholder: string }) {
  return (
    <View style={[st.entrada, { height: 44, backgroundColor: cor.superficie }]}>
      <Feather name="search" size={17} color={cor.textoTerc} />
      <TextInput
        value={valor}
        onChangeText={aoMudar}
        placeholder={placeholder}
        placeholderTextColor={cor.textoTerc}
        style={st.texto}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel={placeholder}
      />
      {!!valor && (
        <Pressable onPress={() => aoMudar('')} accessibilityLabel="Limpar busca" hitSlop={10}>
          <Feather name="x-circle" size={17} color={cor.textoTerc} />
        </Pressable>
      )}
    </View>
  )
}

// ── Caixa de seleção ─────────────────────────────────────────────────────────

export function Marcador({ marcado, aoMudar, rotulo, descricao }: { marcado: boolean; aoMudar: (v: boolean) => void; rotulo: string; descricao?: string }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: marcado }}
      onPress={() => {
        toque()
        aoMudar(!marcado)
      }}
      style={st.marcador}
    >
      <View style={[st.caixa, marcado && { backgroundColor: cor.escuro, borderColor: cor.escuro }]}>{marcado && <Feather name="check" size={15} color="#fff" />}</View>
      <View style={{ flex: 1 }}>
        <T v="corpoForte" style={{ fontSize: 14 }}>
          {rotulo}
        </T>
        {!!descricao && <T v="pequeno">{descricao}</T>}
      </View>
    </Pressable>
  )
}

const st = StyleSheet.create({
  entrada: {
    height: 50,
    borderRadius: raio.md,
    borderWidth: 1,
    borderColor: cor.bordaForte,
    backgroundColor: cor.superficie,
    paddingHorizontal: esp.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: esp.sm,
  },
  foco: { borderColor: cor.escuro, borderWidth: 1.5 },
  erro: { borderColor: cor.perigo },
  texto: { flex: 1, fontFamily: fonte.regular, fontSize: 16, color: cor.texto, paddingVertical: 0 },
  opcao: { flexDirection: 'row', alignItems: 'center', gap: esp.md, paddingHorizontal: esp.xl, paddingVertical: 14, minHeight: 52 },
  seg: { flexDirection: 'row', backgroundColor: cor.superficieAlt, borderRadius: raio.md, padding: 3, gap: 3 },
  segItem: { flex: 1, height: 36, borderRadius: raio.sm + 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: esp.sm },
  segSel: { backgroundColor: cor.superficie, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  chip: { height: 36, borderRadius: 18, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: cor.superficie, borderWidth: 1, borderColor: cor.borda },
  chipSel: { backgroundColor: cor.escuro, borderColor: cor.escuro },
  chipNum: { borderRadius: 9, paddingHorizontal: 6, minWidth: 20, alignItems: 'center', backgroundColor: cor.superficieAlt },
  marcador: { flexDirection: 'row', alignItems: 'flex-start', gap: esp.md, paddingVertical: esp.xs },
  caixa: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: cor.bordaForte, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
})

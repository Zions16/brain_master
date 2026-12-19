import * as React from 'react'
import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Feather } from '@expo/vector-icons'
import { cor, esp, raio, sombra } from '@/constants/theme'
import type { Icone } from '@/lib/perfis'
import { useToast } from '@/lib/toast'
import { T } from './base'
import { Botao } from './Botao'

// ── Selo de status (sempre ícone + texto, nunca só cor) ──────────────────────

export type Tom = 'neutro' | 'sucesso' | 'alerta' | 'perigo' | 'info' | 'marca' | 'escuro'

const TOM: Record<Tom, { fundo: string; texto: string }> = {
  neutro: { fundo: cor.superficieAlt, texto: '#3f3f46' },
  sucesso: { fundo: cor.sucessoFundo, texto: cor.sucesso },
  alerta: { fundo: cor.alertaFundo, texto: cor.alerta },
  perigo: { fundo: cor.perigoFundo, texto: cor.perigo },
  info: { fundo: cor.infoFundo, texto: cor.info },
  marca: { fundo: cor.marcaSuave, texto: '#9a3412' },
  escuro: { fundo: cor.escuro, texto: cor.textoInverso },
}

export function Selo({ tom = 'neutro', icone, children }: { tom?: Tom; icone?: Icone; children: React.ReactNode }) {
  const t = TOM[tom]
  return (
    <View style={[st.selo, { backgroundColor: t.fundo }]}>
      {icone && <Feather name={icone} size={12} color={t.texto} />}
      <T v="legenda" cor={t.texto} style={{ fontFamily: 'DMSans_600SemiBold' }} numberOfLines={1}>
        {children}
      </T>
    </View>
  )
}

// ── Aviso em faixa ───────────────────────────────────────────────────────────

export function Aviso({ tom = 'info', icone = 'info', titulo, children, acao }: { tom?: Exclude<Tom, 'escuro' | 'neutro'> | 'neutro'; icone?: Icone; titulo?: string; children?: React.ReactNode; acao?: React.ReactNode }) {
  const t = TOM[tom]
  return (
    <View style={[st.aviso, { backgroundColor: t.fundo }]}>
      <Feather name={icone} size={18} color={t.texto} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, gap: 2 }}>
        {!!titulo && (
          <T v="corpoForte" cor={t.texto} style={{ fontSize: 14 }}>
            {titulo}
          </T>
        )}
        {typeof children === 'string' ? (
          <T v="pequeno" cor={t.texto}>
            {children}
          </T>
        ) : (
          children
        )}
        {acao}
      </View>
    </View>
  )
}

// ── Estados vazios, erro e carregamento ──────────────────────────────────────

export function Vazio({ icone = 'inbox', titulo, descricao, acao }: { icone?: Icone; titulo: string; descricao?: string; acao?: React.ReactNode }) {
  return (
    <View style={st.vazio}>
      <View style={st.vazioIcone}>
        <Feather name={icone} size={22} color={cor.textoSec} />
      </View>
      <T v="subtitulo" style={{ textAlign: 'center' }}>
        {titulo}
      </T>
      {!!descricao && (
        <T v="pequeno" style={{ textAlign: 'center', maxWidth: 300 }}>
          {descricao}
        </T>
      )}
      {acao && <View style={{ marginTop: esp.sm }}>{acao}</View>}
    </View>
  )
}

export function ErroEstado({ erro, aoTentar }: { erro: Error | null; aoTentar?: () => void }) {
  const semAcesso = erro?.name === 'DemoError' && /acesso|perfil|vinculada|só pode/i.test(erro.message)
  return (
    <Vazio
      icone={semAcesso ? 'lock' : 'alert-triangle'}
      titulo={semAcesso ? 'Seu perfil não acessa esta informação' : 'Não foi possível carregar'}
      descricao={erro?.message}
      acao={aoTentar && !semAcesso ? <Botao titulo="Tentar de novo" variante="secundario" tamanho="sm" onPress={aoTentar} /> : undefined}
    />
  )
}

export function Esqueleto({ altura = 16, largura = '100%', raioBorda = raio.sm }: { altura?: number; largura?: number | `${number}%`; raioBorda?: number }) {
  const op = React.useRef(new Animated.Value(0.55)).current
  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(op, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(op, { toValue: 0.55, duration: 650, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [op])
  return <Animated.View style={{ height: altura, width: largura, borderRadius: raioBorda, backgroundColor: cor.borda, opacity: op }} />
}

export function Carregando({ linhas = 4 }: { linhas?: number }) {
  return (
    <View style={{ gap: esp.md }} accessibilityLabel="Carregando" accessible>
      <Esqueleto altura={92} raioBorda={raio.lg} />
      {Array.from({ length: linhas }).map((_, i) => (
        <Esqueleto key={i} altura={64} raioBorda={raio.lg} />
      ))}
    </View>
  )
}

// ── Toast ────────────────────────────────────────────────────────────────────

export function ToastHost() {
  const atual = useToast((s) => s.atual)
  const fechar = useToast((s) => s.fechar)
  const insets = useSafeAreaInsets()
  const y = React.useRef(new Animated.Value(-120)).current

  React.useEffect(() => {
    if (!atual) return
    y.setValue(-120)
    Animated.spring(y, { toValue: 0, useNativeDriver: true, damping: 18, stiffness: 220 }).start()
    const t = setTimeout(() => {
      Animated.timing(y, { toValue: -140, duration: 200, useNativeDriver: true }).start(() => fechar())
    }, 3200)
    return () => clearTimeout(t)
  }, [atual, y, fechar])

  if (!atual) return null
  const icone: Icone = atual.tipo === 'sucesso' ? 'check-circle' : atual.tipo === 'erro' ? 'alert-circle' : 'info'
  const corIcone = atual.tipo === 'sucesso' ? '#34d399' : atual.tipo === 'erro' ? '#f87171' : '#fdba74'
  return (
    <Animated.View pointerEvents="box-none" style={[st.toastWrap, { top: insets.top + esp.sm, transform: [{ translateY: y }] }]}>
      <Pressable onPress={fechar} style={st.toast} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Feather name={icone} size={20} color={corIcone} style={{ marginTop: 1 }} />
        <View style={{ flex: 1 }}>
          <T v="corpoForte" cor={cor.textoInverso} style={{ fontSize: 14 }}>
            {atual.titulo}
          </T>
          {!!atual.descricao && (
            <T v="pequeno" cor="#a1a1aa">
              {atual.descricao}
            </T>
          )}
        </View>
      </Pressable>
    </Animated.View>
  )
}

const st = StyleSheet.create({
  selo: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: raio.pilula, alignSelf: 'flex-start' },
  aviso: { flexDirection: 'row', gap: esp.md, padding: esp.md + 2, borderRadius: raio.md },
  vazio: { alignItems: 'center', gap: esp.sm, paddingVertical: esp.xxxl, paddingHorizontal: esp.xl },
  vazioIcone: { width: 52, height: 52, borderRadius: 26, backgroundColor: cor.superficieAlt, alignItems: 'center', justifyContent: 'center', marginBottom: esp.xs },
  toastWrap: { position: 'absolute', left: esp.md, right: esp.md, zIndex: 100 },
  toast: { flexDirection: 'row', gap: esp.md, padding: esp.md + 2, borderRadius: raio.lg, backgroundColor: cor.escuro, ...sombra.flutuante },
})

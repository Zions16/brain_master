import * as React from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { brl, iniciais } from '@brain-master/demo'
import { cor, corGrafico, esp, fonte, raio } from '@/constants/theme'
import type { Icone } from '@/lib/perfis'
import { toque } from '@/lib/toast'
import { Cartao, T } from './base'

// ── Indicador (KPI) ──────────────────────────────────────────────────────────

export function Indicador({
  rotulo,
  valor,
  dica,
  icone,
  escuro,
  variacao,
  onPress,
}: {
  rotulo: string
  valor: string
  dica?: string
  icone?: Icone
  escuro?: boolean
  /** variação percentual (ex.: -12.5) mostrada com seta e sinal */
  variacao?: number
  onPress?: () => void
}) {
  const corp = (
    <Cartao escuro={escuro} style={[{ flex: 1, minHeight: 112, gap: 6 }, escuro && st.kpiEscuro]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: esp.sm }}>
        <T v="pequeno" cor={escuro ? '#d4d4d8' : cor.textoSec} numberOfLines={2} style={{ flex: 1 }}>
          {rotulo}
        </T>
        {icone && <Feather name={icone} size={16} color={escuro ? cor.marca : cor.textoTerc} />}
      </View>
      <T v="numeroGrande" cor={escuro ? cor.textoInverso : cor.texto} adjustsFontSizeToFit numberOfLines={1}>
        {valor}
      </T>
      {variacao !== undefined && Number.isFinite(variacao) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Feather name={variacao >= 0 ? 'arrow-up-right' : 'arrow-down-right'} size={13} color={variacao >= 0 ? cor.sucesso : cor.perigo} />
          <T v="legenda" cor={variacao >= 0 ? cor.sucesso : cor.perigo} style={{ fontFamily: fonte.semi }}>
            {`${variacao >= 0 ? '+' : ''}${variacao.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}
          </T>
          <T v="legenda" numberOfLines={1} style={{ flex: 1 }}>
            {dica}
          </T>
        </View>
      )}
      {variacao === undefined && !!dica && (
        <T v="legenda" cor={escuro ? '#a1a1aa' : cor.textoTerc} numberOfLines={2}>
          {dica}
        </T>
      )}
    </Cartao>
  )
  if (!onPress) return corp
  return (
    <Pressable style={{ flex: 1 }} onPress={onPress} accessibilityRole="button">
      {({ pressed }) => <View style={[{ flex: 1 }, pressed && { transform: [{ scale: 0.98 }] }]}>{corp}</View>}
    </Pressable>
  )
}

export function GradeIndicadores({ children }: { children: React.ReactNode }) {
  const itens = React.Children.toArray(children)
  const linhas: React.ReactNode[][] = []
  for (let i = 0; i < itens.length; i += 2) linhas.push(itens.slice(i, i + 2))
  return (
    <View style={{ gap: esp.md }}>
      {linhas.map((l, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: esp.md }}>
          {l.map((item, j) => (
            // colunas de largura igual, independente do conteúdo
            <View key={j} style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
              {item}
            </View>
          ))}
          {l.length === 1 && <View style={{ flex: 1, flexBasis: 0 }} />}
        </View>
      ))}
    </View>
  )
}

// ── Progresso ────────────────────────────────────────────────────────────────

export function Progresso({ valor, cor: c = cor.marca, altura = 6, rotulo }: { valor: number; cor?: string; altura?: number; rotulo?: string }) {
  const v = Math.max(0, Math.min(100, valor))
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={rotulo}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v) }}
      style={{ height: altura, borderRadius: altura, backgroundColor: cor.superficieAlt, overflow: 'hidden' }}
    >
      <View style={{ width: `${v}%`, height: '100%', borderRadius: altura, backgroundColor: c }} />
    </View>
  )
}

// ── Avatar ───────────────────────────────────────────────────────────────────

const AVATAR_CORES = [
  ['#ffedd5', '#9a3412'],
  ['#dbeafe', '#1e40af'],
  ['#ccfbf1', '#115e59'],
  ['#fae8ff', '#86198f'],
  ['#ecfccb', '#3f6212'],
] as const

export function Avatar({ nome, tamanho = 40 }: { nome: string; tamanho?: number }) {
  const h = Array.from(nome).reduce((a, c) => a + c.charCodeAt(0), 0)
  const [fundo, texto] = AVATAR_CORES[h % AVATAR_CORES.length]
  return (
    <View style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: fundo, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no">
      <T v="corpoForte" cor={texto} style={{ fontSize: tamanho * 0.36 }}>
        {iniciais(nome)}
      </T>
    </View>
  )
}

// ── Gráfico de colunas (toque numa coluna para ver o valor) ──────────────────

export function GraficoColunas({
  dados,
  altura = 140,
  formatar = brl,
  corBarra = corGrafico[0],
  destacarUltima = true,
}: {
  dados: Array<{ rotulo: string; valor: number }>
  altura?: number
  formatar?: (v: number) => string
  corBarra?: string
  destacarUltima?: boolean
}) {
  const [sel, setSel] = React.useState<number | null>(null)
  const max = Math.max(1, ...dados.map((d) => d.valor))
  const ativo = sel ?? (destacarUltima ? dados.length - 1 : null)
  const media = dados.length ? dados.reduce((a, d) => a + d.valor, 0) / dados.length : 0
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: esp.md }}>
        <T v="numero" style={{ fontSize: 17 }}>
          {ativo !== null && dados[ativo] ? formatar(dados[ativo].valor) : ''}
        </T>
        <T v="legenda">{ativo !== null && dados[ativo] ? dados[ativo].rotulo : ''}</T>
      </View>
      <View style={{ height: altura, flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
        <View pointerEvents="none" style={[st.media, { bottom: (media / max) * altura }]} />
        {dados.map((d, i) => (
          <Pressable
            key={d.rotulo + i}
            accessibilityRole="button"
            accessibilityLabel={`${d.rotulo}: ${formatar(d.valor)}`}
            onPress={() => {
              toque()
              setSel(i)
            }}
            style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}
          >
            <View
              style={{
                height: Math.max(3, (d.valor / max) * altura),
                borderTopLeftRadius: 4,
                borderTopRightRadius: 4,
                backgroundColor: corBarra,
                opacity: ativo === null || ativo === i ? 1 : 0.35,
              }}
            />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
        {dados.map((d, i) => (
          <T key={d.rotulo + i} v="legenda" numberOfLines={1} style={{ flex: 1, textAlign: 'center', fontSize: 10 }}>
            {dados.length > 8 && i % 2 === 1 ? '' : d.rotulo}
          </T>
        ))}
      </View>
      <T v="legenda" style={{ marginTop: esp.sm }}>
        Linha tracejada: média de {formatar(media)}. Toque numa coluna para ver o valor.
      </T>
    </View>
  )
}

// ── Ranking em barras horizontais ────────────────────────────────────────────

export function Ranking({ itens, formatar = brl, limite = 6 }: { itens: Array<{ rotulo: string; valor: number; detalhe?: string }>; formatar?: (v: number) => string; limite?: number }) {
  const lista = itens.slice(0, limite)
  const max = Math.max(1, ...lista.map((i) => i.valor))
  return (
    <View style={{ gap: esp.md }}>
      {lista.map((i, n) => (
        <View key={i.rotulo + n} style={{ gap: 6 }} accessible accessibilityLabel={`${i.rotulo}: ${formatar(i.valor)}`}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: esp.md }}>
            <T v="pequeno" cor={cor.texto} numberOfLines={1} style={{ flex: 1 }}>
              {i.rotulo}
            </T>
            <T v="numero" style={{ fontSize: 13 }}>
              {formatar(i.valor)}
            </T>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: cor.superficieAlt }}>
            <View style={{ width: `${(i.valor / max) * 100}%`, height: 8, borderRadius: 4, backgroundColor: corGrafico[0] }} />
          </View>
          {!!i.detalhe && <T v="legenda">{i.detalhe}</T>}
        </View>
      ))}
    </View>
  )
}

// ── Colunas agrupadas (duas séries) ──────────────────────────────────────────

export function ColunasDuplas({ dados, series, altura = 130 }: { dados: Array<{ rotulo: string; a: number; b: number }>; series: [string, string]; altura?: number }) {
  const max = Math.max(1, ...dados.flatMap((d) => [d.a, d.b]))
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: esp.lg, marginBottom: esp.md }}>
        {series.map((nome, i) => (
          <View key={nome} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: corGrafico[i] }} />
            <T v="legenda" cor={cor.textoSec}>
              {nome}
            </T>
          </View>
        ))}
      </View>
      <View style={{ height: altura, flexDirection: 'row', alignItems: 'flex-end', gap: esp.lg }}>
        {dados.map((d) => (
          <View key={d.rotulo} style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: '100%' }} accessible accessibilityLabel={`${d.rotulo}: ${series[0]} ${brl(d.a)}, ${series[1]} ${brl(d.b)}`}>
            {[d.a, d.b].map((v, i) => (
              <View key={i} style={{ flex: 1, height: Math.max(3, (v / max) * altura), backgroundColor: corGrafico[i], borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
            ))}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: esp.lg, marginTop: 6 }}>
        {dados.map((d) => (
          <T key={d.rotulo} v="legenda" style={{ flex: 1, textAlign: 'center' }}>
            {d.rotulo}
          </T>
        ))}
      </View>
    </View>
  )
}

// ── Lista de pares rótulo/valor ──────────────────────────────────────────────

export function Pares({ itens }: { itens: Array<{ rotulo: string; valor: React.ReactNode } | false | null | undefined> }) {
  const lista = itens.filter(Boolean) as Array<{ rotulo: string; valor: React.ReactNode }>
  return (
    <View>
      {lista.map((i, n) => (
        <View key={i.rotulo} style={[st.par, n > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cor.borda }]}>
          <T v="pequeno" style={{ flexShrink: 0, maxWidth: '45%' }}>
            {i.rotulo}
          </T>
          {typeof i.valor === 'string' || typeof i.valor === 'number' ? (
            <T v="corpoForte" style={{ fontSize: 14, flex: 1, textAlign: 'right' }}>
              {i.valor}
            </T>
          ) : (
            i.valor
          )}
        </View>
      ))}
    </View>
  )
}

const st = StyleSheet.create({
  kpiEscuro: { borderTopWidth: 3, borderTopColor: cor.marca },
  media: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed', borderColor: cor.textoTerc, zIndex: 1 },
  par: { flexDirection: 'row', alignItems: 'center', gap: esp.md, paddingVertical: esp.md, minHeight: 44, borderRadius: raio.sm },
})

import * as React from 'react'
import { StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { Feather } from '@expo/vector-icons'
import { brl, dataCurta, qtd, relativo, rotuloCurtoPeriodo, type MedicaoView, type ObraResumo, type Pagamento } from '@brain-master/demo'
import { cor, esp, raio } from '@/constants/theme'
import { Avatar, Cartao, Progresso, T, Tocavel } from '@/components/ui'
import { SeloMedicao, SeloObra, SeloPagamento } from './status'

export function MedicaoItem({ m, mostrarFuncionario = true, primeiro }: { m: MedicaoView; mostrarFuncionario?: boolean; primeiro?: boolean }) {
  const riscada = m.status === 'corrigida' || m.status === 'cancelada'
  return (
    <Tocavel onPress={() => router.push(`/medicao/${m.id}`)} accessibilityRole="button" accessibilityLabel={`Medição ${m.numero}, ${m.funcionario_nome}, ${m.servico_nome}, ${brl(m.valor_calculado)}`}>
      <View style={[st.linha, !primeiro && st.borda]}>
        {mostrarFuncionario ? <Avatar nome={m.funcionario_nome} tamanho={38} /> : <View style={st.icone}><Feather name="clipboard" size={17} color={cor.textoSec} /></View>}
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.sm }}>
            <T v="corpoForte" numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>
              {mostrarFuncionario ? m.funcionario_nome : m.servico_nome}
            </T>
            <T v="numero" style={[{ fontSize: 14 }, riscada && { textDecorationLine: 'line-through', color: cor.textoTerc }]}>
              {brl(m.valor_calculado)}
            </T>
          </View>
          <T v="pequeno" numberOfLines={1}>
            {qtd(m.quantidade, m.unidade)} · {mostrarFuncionario ? m.servico_nome : m.obra_nome}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.sm, marginTop: 2 }}>
            <SeloMedicao status={m.status} />
            <T v="legenda" numberOfLines={1} style={{ flex: 1 }}>
              #{m.numero} · {dataCurta(m.data)}
            </T>
          </View>
        </View>
      </View>
    </Tocavel>
  )
}

export function ListaMedicoes({ itens, mostrarFuncionario, vazio }: { itens: MedicaoView[]; mostrarFuncionario?: boolean; vazio?: React.ReactNode }) {
  if (!itens.length) return <>{vazio}</>
  return (
    <Cartao style={{ padding: 0, overflow: 'hidden' }}>
      {itens.map((m, i) => (
        <MedicaoItem key={m.id} m={m} mostrarFuncionario={mostrarFuncionario} primeiro={i === 0} />
      ))}
    </Cartao>
  )
}

type PagamentoLinha = Pagamento & { funcionario_nome?: string; obra_nome?: string; fechamento_codigo?: string }

export function PagamentoItem({ p, primeiro, onPress, mostrarFuncionario = true }: { p: PagamentoLinha; primeiro?: boolean; onPress?: () => void; mostrarFuncionario?: boolean }) {
  const corpo = (
    <View style={[st.linha, !primeiro && st.borda]}>
      {mostrarFuncionario && p.funcionario_nome ? <Avatar nome={p.funcionario_nome} tamanho={38} /> : <View style={st.icone}><Feather name="credit-card" size={17} color={cor.textoSec} /></View>}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.sm }}>
          <T v="corpoForte" numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>
            {mostrarFuncionario ? p.funcionario_nome : rotuloCurtoPeriodo(p.periodo_inicio, p.periodo_fim)}
          </T>
          <T v="numero" style={{ fontSize: 14 }}>
            {brl(p.valor_total)}
          </T>
        </View>
        <T v="pequeno" numberOfLines={1}>
          {mostrarFuncionario ? `${rotuloCurtoPeriodo(p.periodo_inicio, p.periodo_fim)} · ` : ''}
          {p.obra_nome}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.sm, marginTop: 2 }}>
          <SeloPagamento status={p.status} />
          <T v="legenda" numberOfLines={1} style={{ flex: 1 }}>
            {p.total_medicoes} {p.total_medicoes === 1 ? 'medição' : 'medições'}
            {p.fechamento_codigo ? ` · ${p.fechamento_codigo}` : ''}
            {p.data_pagamento ? ` · pago em ${dataCurta(p.data_pagamento)}` : ''}
          </T>
        </View>
      </View>
      {onPress && <Feather name="chevron-right" size={18} color={cor.textoTerc} />}
    </View>
  )
  if (!onPress) return corpo
  return (
    <Tocavel onPress={onPress} accessibilityRole="button">
      {corpo}
    </Tocavel>
  )
}

export function ObraCartao({ o, ocultarValores }: { o: ObraResumo; ocultarValores?: boolean }) {
  return (
    <Tocavel onPress={() => router.push(`/obra/${o.id}`)} accessibilityRole="button" accessibilityLabel={`Obra ${o.nome}`}>
      <Cartao style={{ gap: esp.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: esp.md }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="legenda" style={{ marginBottom: 2 }}>
              {o.codigo} · {o.tipo}
            </T>
            <T v="subtitulo" numberOfLines={2}>
              {o.nome}
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
              <Feather name="map-pin" size={12} color={cor.textoTerc} />
              <T v="pequeno" numberOfLines={1} style={{ flex: 1 }}>
                {o.cidade} · {o.cliente}
              </T>
            </View>
          </View>
          <SeloObra status={o.status} />
        </View>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="legenda">Avanço físico</T>
            <T v="numero" style={{ fontSize: 13 }}>
              {o.avanco_fisico}%
            </T>
          </View>
          <Progresso valor={o.avanco_fisico} rotulo={`Avanço físico ${o.avanco_fisico}%`} />
        </View>
        <View style={st.metricas}>
          <Metrica rotulo="Equipe" valor={`${o.equipe_ativa}`} />
          {!ocultarValores && <Metrica rotulo="Produção" valor={brl(o.total_produzido)} />}
          <Metrica rotulo={o.dias_restantes >= 0 ? 'Prazo' : 'Atraso'} valor={o.status === 'encerrada' ? 'Concluída' : o.dias_restantes >= 0 ? `${o.dias_restantes} dias` : `${-o.dias_restantes} dias`} />
        </View>
        {o.pendentes_aprovacao > 0 && !ocultarValores && (
          <View style={st.pendente}>
            <Feather name="clock" size={13} color={cor.alerta} />
            <T v="legenda" cor={cor.alerta}>
              {o.pendentes_aprovacao} {o.pendentes_aprovacao === 1 ? 'medição aguarda' : 'medições aguardam'} aprovação
            </T>
          </View>
        )}
      </Cartao>
    </Tocavel>
  )
}

function Metrica({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <T v="legenda">{rotulo}</T>
      <T v="numero" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 14 }}>
        {valor}
      </T>
    </View>
  )
}

export function AtividadeItem({ descricao, autor, data, primeiro }: { descricao: string; autor: string; data: string; primeiro?: boolean }) {
  return (
    <View style={[st.linha, !primeiro && st.borda, { alignItems: 'flex-start' }]}>
      <View style={[st.ponto]} />
      <View style={{ flex: 1, gap: 2 }}>
        <T v="corpo" style={{ fontSize: 14 }}>
          {descricao}
        </T>
        <T v="legenda">
          {autor} · {relativo(data)}
        </T>
      </View>
    </View>
  )
}

const st = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: esp.md, paddingHorizontal: esp.lg, paddingVertical: esp.md + 2 },
  borda: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cor.borda },
  icone: { width: 38, height: 38, borderRadius: 19, backgroundColor: cor.superficieAlt, alignItems: 'center', justifyContent: 'center' },
  metricas: { flexDirection: 'row', gap: esp.md, paddingTop: esp.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cor.borda },
  pendente: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: cor.alertaFundo, borderRadius: raio.sm, paddingHorizontal: esp.sm, paddingVertical: 6 },
  ponto: { width: 8, height: 8, borderRadius: 4, backgroundColor: cor.marca, marginTop: 7 },
})

import * as React from 'react'
import { Share, View } from 'react-native'
import { Stack } from 'expo-router'
import { addDays, brl, brlCompact, hojeISO, parseISODate, pct, qtd, toISODate } from '@brain-master/demo'
import { useObras, useRelatorio } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { Botao, Carregando, Cartao, Chips, ErroEstado, GradeIndicadores, GraficoColunas, Indicador, Pares, Ranking, Secao, Seletor, T, Tela } from '@/components/ui'
import { PagamentoItem } from '@/components/domain/listas'
import { Restrito } from '@/components/domain/acesso'

type Tipo = 'producao' | 'obras' | 'funcionarios' | 'financeiro' | 'pagamentos'
type Preset = 'mes' | 'mes_anterior' | '30' | '90'

const TIPOS: Array<{ valor: Tipo; rotulo: string }> = [
  { valor: 'producao', rotulo: 'Produção' },
  { valor: 'obras', rotulo: 'Por obra' },
  { valor: 'funcionarios', rotulo: 'Por funcionário' },
  { valor: 'financeiro', rotulo: 'Financeiro' },
  { valor: 'pagamentos', rotulo: 'Pagamentos' },
]

function intervalo(p: Preset) {
  const hoje = hojeISO()
  const d = parseISODate(hoje)
  if (p === 'mes') return { inicio: toISODate(new Date(d.getFullYear(), d.getMonth(), 1)), fim: hoje }
  if (p === 'mes_anterior') return { inicio: toISODate(new Date(d.getFullYear(), d.getMonth() - 1, 1)), fim: toISODate(new Date(d.getFullYear(), d.getMonth(), 0)) }
  return { inicio: addDays(hoje, -Number(p) + 1), fim: hoje }
}

export default function Relatorios() {
  return (
    <Restrito area="financeiro">
      <Conteudo />
    </Restrito>
  )
}

function Conteudo() {
  const [tipo, setTipo] = React.useState<Tipo>('producao')
  const [preset, setPreset] = React.useState<Preset>('mes')
  const [obra, setObra] = React.useState('')
  const { data: obras } = useObras()
  const f = intervalo(preset)
  const { data: d, isLoading, error, refetch } = useRelatorio({ ...f, obra_id: obra || undefined })

  function compartilhar() {
    if (!d) return
    const corpo =
      tipo === 'obras'
        ? d.por_obra.map((o) => `• ${o.nome}: custo ${brl(o.custo)}, receita ${brl(o.receita)}, margem ${pct(o.margem_pct, 1)}`).join('\n')
        : tipo === 'funcionarios'
          ? d.por_funcionario.map((x) => `• ${x.nome} (${x.funcao}): ${brl(x.valor)}`).join('\n')
          : d.por_servico.slice(0, 10).map((s) => `• ${s.nome}: ${qtd(s.quantidade, s.unidade)} · ${brl(s.valor)}`).join('\n')
    Share.share({ message: `${d.empresa}\nRelatório: ${TIPOS.find((t) => t.valor === tipo)?.rotulo}\n${d.rotulo}\n\n${corpo}\n\nTotal aprovado: ${brl(d.totais.custo)}\n\nDocumento demonstrativo com dados fictícios (Brain Master).` })
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Relatórios' }} />
      <Tela>
        <Chips valor={tipo} aoMudar={setTipo} opcoes={TIPOS} />
        <Chips
          valor={preset}
          aoMudar={setPreset}
          opcoes={[
            { valor: 'mes', rotulo: 'Este mês' },
            { valor: 'mes_anterior', rotulo: 'Mês anterior' },
            { valor: '30', rotulo: '30 dias' },
            { valor: '90', rotulo: '90 dias' },
          ]}
        />
        <Seletor titulo="Obra" valor={obra} placeholder="Todas as obras" aoMudar={(v) => setObra(v === 'todas' ? '' : v)} opcoes={[{ valor: 'todas', rotulo: 'Todas as obras' }, ...(obras ?? []).map((o) => ({ valor: o.id, rotulo: o.nome }))]} />
        {isLoading ? (
          <Carregando />
        ) : error || !d ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : (
          <>
            <T v="legenda">
              {d.rotulo} · {d.totais.medicoes} {d.totais.medicoes === 1 ? 'medição aprovada' : 'medições aprovadas'}
            </T>
            <GradeIndicadores>
              <Indicador rotulo="Custo de mão de obra" valor={brl(d.totais.custo)} icone="users" escuro />
              <Indicador rotulo="Receita medida" valor={brl(d.totais.receita)} icone="trending-up" />
              <Indicador rotulo="Margem" valor={brl(d.totais.receita - d.totais.custo)} dica={d.totais.receita ? pct(((d.totais.receita - d.totais.custo) / d.totais.receita) * 100, 1) : undefined} icone="percent" />
              <Indicador rotulo="Pago no período" valor={brl(d.totais.pago)} dica={`${brl(d.totais.pendente)} pendente`} icone="check-circle" />
            </GradeIndicadores>

            {tipo === 'producao' && (
              <>
                <Secao titulo={d.serie_passo === 'semana' ? 'Produção por semana' : 'Produção por dia'}>
                  <Cartao>
                    <GraficoColunas dados={d.serie} formatar={brl} />
                  </Cartao>
                </Secao>
                <Secao titulo="Por categoria">
                  <Cartao>
                    <Ranking itens={d.por_categoria.map((c) => ({ rotulo: c.categoria, valor: c.valor }))} />
                  </Cartao>
                </Secao>
                <Secao titulo="Serviços mais produzidos">
                  <Cartao>
                    <Ranking itens={d.por_servico.map((s) => ({ rotulo: s.nome, valor: s.valor, detalhe: `${qtd(s.quantidade, s.unidade)} · ${s.obra}` }))} limite={8} />
                  </Cartao>
                </Secao>
              </>
            )}
            {tipo === 'obras' && (
              <View style={{ gap: esp.sm }}>
                {d.por_obra.map((o) => (
                  <Cartao key={o.id} style={{ paddingVertical: esp.sm }}>
                    <T v="corpoForte" style={{ paddingTop: esp.sm }}>
                      {o.nome}
                    </T>
                    <Pares
                      itens={[
                        { rotulo: 'Custo de mão de obra', valor: brl(o.custo) },
                        { rotulo: 'Receita medida', valor: brl(o.receita) },
                        { rotulo: 'Margem', valor: `${brl(o.margem)} (${pct(o.margem_pct, 1)})` },
                        { rotulo: 'Medições', valor: String(o.medicoes) },
                      ]}
                    />
                  </Cartao>
                ))}
              </View>
            )}
            {tipo === 'funcionarios' && (
              <Cartao>
                <Ranking itens={d.por_funcionario.map((x) => ({ rotulo: x.nome, valor: x.valor, detalhe: `${x.funcao} · ${x.medicoes} medições` }))} limite={20} />
              </Cartao>
            )}
            {tipo === 'financeiro' && (
              <Cartao style={{ paddingVertical: esp.xs }}>
                <Pares
                  itens={[
                    { rotulo: 'Receita medida', valor: brl(d.totais.receita) },
                    { rotulo: 'Custo de mão de obra', valor: brl(d.totais.custo) },
                    { rotulo: 'Margem bruta', valor: brl(d.totais.receita - d.totais.custo) },
                    { rotulo: 'Pago', valor: brl(d.totais.pago) },
                    { rotulo: 'Pendente de pagamento', valor: brl(d.totais.pendente) },
                    { rotulo: 'Medições corrigidas', valor: String(d.totais.corrigidas) },
                    { rotulo: 'Medições canceladas', valor: String(d.totais.canceladas) },
                    { rotulo: 'Aguardando aprovação', valor: String(d.totais.pendentes_aprovacao) },
                  ]}
                />
              </Cartao>
            )}
            {tipo === 'pagamentos' && (
              <Cartao style={{ padding: 0, overflow: 'hidden' }}>
                {d.pagamentos.length === 0 ? (
                  <T v="pequeno" style={{ padding: esp.lg }}>
                    Nenhum pagamento no período.
                  </T>
                ) : (
                  d.pagamentos.slice(0, 40).map((p, i) => <PagamentoItem key={p.id} p={p} primeiro={i === 0} />)
                )}
              </Cartao>
            )}
            <Botao titulo="Compartilhar relatório" icone="share-2" variante="secundario" onPress={compartilhar} />
            <T v="legenda" cor={cor.textoTerc} style={{ textAlign: 'center' }}>
              Valores consideram apenas medições aprovadas. {brlCompact(d.totais.custo)} no período.
            </T>
          </>
        )}
      </Tela>
    </>
  )
}

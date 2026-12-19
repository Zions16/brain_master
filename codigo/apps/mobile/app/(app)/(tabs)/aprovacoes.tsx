import * as React from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { brl, dataCurta, qtd, relativo, type MedicaoView } from '@brain-master/demo'
import { useAprovacoes, useRepoMutation } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { repo, MODO_DEMONSTRACAO } from '@/data'
import { FilaApi } from '@/components/domain/FilaApi'
import { useSessao } from '@/lib/sessao'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import { Aviso, Avatar, Botao, Cabecalho, Carregando, Cartao, ErroEstado, Folha, Segmentado, T, Tela, Tocavel, Vazio } from '@/components/ui'
import { SeloMedicao } from '@/components/domain/status'
import { MotivoFolha } from '@/components/domain/acoes'
import { Restrito } from '@/components/domain/acesso'

export default function Aprovacoes() {
  const u = useSessao(s => s.usuario)
  if (!MODO_DEMONSTRACAO) return <FilaApi key={u?.empresa_id+':'+u?.id+':'+u?.perfil} />
  return <Demo />
}

function Demo() {
  return (
    <Restrito area="aprovacoes">
      <Fila />
    </Restrito>
  )
}

function Fila() {
  const { data, isLoading, error, refetch } = useAprovacoes()
  const [aba, setAba] = React.useState<'fila' | 'historico'>('fila')
  const [rejeitando, setRejeitando] = React.useState<MedicaoView | null>(null)
  const [lote, setLote] = React.useState(false)
  const [aprovandoLote, setAprovandoLote] = React.useState(false)
  const qc = useQueryClient()
  const aprovar = useRepoMutation('aprovarMedicao', { sucesso: (m) => `Medição #${m.numero} aprovada` })
  const rejeitar = useRepoMutation('rejeitarMedicao', { sucesso: (m) => `Medição #${m.numero} rejeitada`, onSuccess: () => setRejeitando(null) })
  const pendentes = data?.pendentes ?? []
  const total = pendentes.reduce((a, m) => a + m.valor_calculado, 0)

  async function aprovarTodas() {
    setAprovandoLote(true)
    try {
      for (const m of pendentes) await repo.aprovarMedicao(m.id, 'Aprovada em lote.')
      toast.sucesso(`${pendentes.length} ${pendentes.length === 1 ? 'medição aprovada' : 'medições aprovadas'}`)
      setLote(false)
    } catch (e) {
      toast.erro((e as Error).message)
    } finally {
      setAprovandoLote(false)
      qc.invalidateQueries()
    }
  }

  return (
    <Tela abas>
      <Cabecalho titulo="Aprovações" subtitulo="Medições registradas pelos engenheiros em campo" />
      <Segmentado
        valor={aba}
        aoMudar={setAba}
        opcoes={[
          { valor: 'fila', rotulo: 'Fila', contagem: pendentes.length },
          { valor: 'historico', rotulo: 'Histórico' },
        ]}
      />
      {isLoading ? (
        <Carregando />
      ) : error || !data ? (
        <ErroEstado erro={error} aoTentar={refetch} />
      ) : aba === 'fila' ? (
        pendentes.length === 0 ? (
          <Vazio icone="check-circle" titulo="Fila zerada" descricao="Nenhuma medição aguardando aprovação. As próximas aparecem aqui assim que forem registradas em campo." />
        ) : (
          <>
            <Cartao style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md }}>
              <View style={{ flex: 1 }}>
                <T v="legenda">Aguardando aprovação</T>
                <T v="numeroGrande">{brl(total)}</T>
                <T v="legenda">Só entram no pagamento depois de aprovadas</T>
              </View>
              <Botao titulo="Aprovar todas" variante="escuro" tamanho="sm" onPress={() => setLote(true)} />
            </Cartao>
            <View style={{ gap: esp.md }}>
              {pendentes.map((m) => (
                <CartaoAprovacao key={m.id} m={m} aoAprovar={() => aprovar.mutate([m.id])} aoRejeitar={() => setRejeitando(m)} aprovando={aprovar.isPending && aprovar.variables?.[0] === m.id} />
              ))}
            </View>
          </>
        )
      ) : data.decisoes.length === 0 ? (
        <Vazio icone="clock" titulo="Nenhuma decisão ainda" />
      ) : (
        <View style={{ gap: esp.sm }}>
          {data.decisoes.map((h) => (
            <Tocavel key={h.id} onPress={() => router.push(`/medicao/${h.medicao.id}`)} accessibilityRole="button">
              <Cartao style={{ gap: 6, padding: esp.md + 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.sm }}>
                  <SeloMedicao status={h.acao === 'aprovada' ? 'ativa' : 'cancelada'} />
                  <T v="corpoForte" numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>
                    #{h.medicao.numero} · {h.medicao.funcionario_nome}
                  </T>
                  <T v="numero" style={{ fontSize: 14 }}>
                    {brl(h.medicao.valor_calculado)}
                  </T>
                </View>
                <T v="pequeno" numberOfLines={2}>
                  {h.motivo}
                </T>
                <T v="legenda">
                  {h.alterado_por_nome} · {relativo(h.data_alteracao)}
                </T>
              </Cartao>
            </Tocavel>
          ))}
        </View>
      )}

      {rejeitando && (
        <MotivoFolha
          aberta={!!rejeitando}
          aoFechar={() => setRejeitando(null)}
          titulo={`Rejeitar medição #${rejeitando.numero}`}
          descricao="A medição fica cancelada com o motivo no histórico. O engenheiro vê a decisão."
          rotuloBotao="Rejeitar"
          carregando={rejeitar.isPending}
          aoConfirmar={(motivo) => rejeitar.mutate([rejeitando.id, motivo])}
        />
      )}
      <Folha
        aberta={lote}
        aoFechar={() => setLote(false)}
        titulo="Aprovar todas?"
        descricao={`${pendentes.length} medições, ${brl(total)} no total.`}
        rodape={
          <>
            <Botao titulo="Voltar" variante="secundario" onPress={() => setLote(false)} style={{ flex: 1 }} />
            <Botao titulo="Aprovar todas" variante="sucesso" carregando={aprovandoLote} onPress={aprovarTodas} style={{ flex: 1.4 }} />
          </>
        }
      >
        <Aviso tom="info">Confira as quantidades antes. Medições aprovadas passam a contar no próximo fechamento.</Aviso>
      </Folha>
    </Tela>
  )
}

function CartaoAprovacao({ m, aoAprovar, aoRejeitar, aprovando }: { m: MedicaoView; aoAprovar: () => void; aoRejeitar: () => void; aprovando: boolean }) {
  return (
    <Cartao style={{ gap: esp.md }}>
      <Tocavel onPress={() => router.push(`/medicao/${m.id}`)} accessibilityRole="button" accessibilityLabel={`Abrir medição ${m.numero}`}>
        <View style={{ flexDirection: 'row', gap: esp.md }}>
          <Avatar nome={m.funcionario_nome} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View style={{ flexDirection: 'row', gap: esp.sm }}>
              <T v="corpoForte" numberOfLines={1} style={{ flex: 1 }}>
                {m.funcionario_nome}
              </T>
              <T v="numero">{brl(m.valor_calculado)}</T>
            </View>
            <T v="pequeno" numberOfLines={1}>
              {qtd(m.quantidade, m.unidade)} · {m.servico_nome}
            </T>
            <T v="legenda" numberOfLines={1}>
              #{m.numero} · {m.obra_nome}
            </T>
            <T v="legenda" numberOfLines={1}>
              Executado em {dataCurta(m.data)} · {m.medido_por_nome} · {relativo(m.created_at)}
            </T>
          </View>
        </View>
        {!!m.observacao && (
          <View style={{ marginTop: esp.sm, padding: esp.sm + 2, borderRadius: 8, backgroundColor: cor.superficieAlt }}>
            <T v="pequeno">“{m.observacao}”</T>
          </View>
        )}
      </Tocavel>
      <View style={{ flexDirection: 'row', gap: esp.sm }}>
        <Botao titulo="Rejeitar" variante="secundario" icone="x" tamanho="sm" onPress={aoRejeitar} style={{ flex: 1 }} />
        <Botao titulo="Aprovar" variante="sucesso" icone="check" tamanho="sm" carregando={aprovando} onPress={aoAprovar} style={{ flex: 1.3 }} />
      </View>
    </Cartao>
  )
}

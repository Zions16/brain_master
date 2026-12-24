// Fechamento de período em 3 etapas: escolher → revisar → confirmar.
// Gera pagamentos PENDENTES. Nada é pago aqui (RN-011: pagar é outro passo, irreversível).
import * as React from 'react'
import { Pressable, View } from 'react-native'
import { Stack, router } from 'expo-router'
import { Feather } from '@expo/vector-icons'
import { brl, hojeISO, periodoQueContem, qtd, ultimosPeriodos, type Periodicidade } from '@brain-master/demo'
import { useObras, usePreviewFechamento, useRepoMutation } from '@/data/hooks'
import { cor, esp, raio } from '@/constants/theme'
import { toque } from '@/lib/toast'
import { Aviso, Avatar, BarraAcao, Botao, Campo, Carregando, Cartao, Chips, Marcador, Segmentado, Selo, T, Tela } from '@/components/ui'
import { Restrito } from '@/components/domain/acesso'

export default function Fechamento() {
  return (
    <Restrito area="financeiro">
      <Assistente />
    </Restrito>
  )
}

const ETAPAS = ['Período', 'Revisão', 'Confirmação']

function Assistente() {
  const { data: obras } = useObras()
  const [etapa, setEtapa] = React.useState(0)
  const [per, setPer] = React.useState<Periodicidade>('semanal')
  const hoje = hojeISO()
  const periodos = ultimosPeriodos(hoje, per, per === 'semanal' ? 6 : 4)
  const [inicio, setInicio] = React.useState(periodoQueContem(hoje, 'semanal').inicio)
  const periodo = periodos.find((p) => p.inicio === inicio) ?? periodos[0]
  const candidatas = (obras ?? []).filter((o) => o.status !== 'encerrada')
  const [selObras, setSelObras] = React.useState<string[] | null>(null)
  const obrasSel = selObras ?? candidatas.filter((o) => o.periodicidade === per).map((o) => o.id)
  const [excluir, setExcluir] = React.useState<string[]>([])
  const [ciente, setCiente] = React.useState(false)
  const { data: prev, isLoading } = usePreviewFechamento(periodo.inicio, periodo.fim, obrasSel, etapa >= 1 && obrasSel.length > 0)
  const confirmar = useRepoMutation('confirmarFechamento', { sucesso: (f) => `Fechamento ${f.codigo} gerado`, onSuccess: (f) => router.replace(`/fechamento/${f.id}`) })

  const linhas = (prev?.linhas ?? []).filter((l) => !excluir.includes(l.chave))
  const total = linhas.reduce((a, l) => a + l.valor, 0)
  const funcionarios = new Set(linhas.map((l) => l.funcionario_id)).size
  const emAndamento = periodo.fim >= hoje

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Fechar período' }} />
      <Tela rodape>
        <View style={{ flexDirection: 'row', gap: esp.sm }} accessibilityLabel={`Etapa ${etapa + 1} de 3: ${ETAPAS[etapa]}`}>
          {ETAPAS.map((e, i) => (
            <View key={e} style={{ flex: 1, gap: 6 }}>
              <View style={{ height: 4, borderRadius: 2, backgroundColor: i <= etapa ? cor.marca : cor.borda }} />
              <T v="legenda" cor={i === etapa ? cor.texto : cor.textoTerc} style={{ fontFamily: 'DMSans_600SemiBold' }}>
                {i + 1}. {e}
              </T>
            </View>
          ))}
        </View>

        {etapa === 0 && (
          <>
            <Campo rotulo="Periodicidade">
              <Segmentado
                valor={per}
                aoMudar={(v) => {
                  setPer(v)
                  setInicio(periodoQueContem(hoje, v).inicio)
                  setSelObras(null)
                }}
                opcoes={[
                  { valor: 'semanal', rotulo: 'Semanal' },
                  { valor: 'quinzenal', rotulo: 'Quinzenal' },
                  { valor: 'mensal', rotulo: 'Mensal' },
                ]}
              />
            </Campo>
            <Campo rotulo="Período">
              <Chips valor={periodo.inicio} aoMudar={setInicio} opcoes={periodos.map((p, i) => ({ valor: p.inicio, rotulo: i === 0 ? `Atual · ${p.rotulo}` : p.rotulo }))} />
            </Campo>
            {emAndamento && (
              <Aviso tom="info" icone="info">
                Este período ainda está em andamento. Na demonstração é possível fechá-lo antes para ver o fluxo completo.
              </Aviso>
            )}
            <Campo rotulo="Obras incluídas" dica="Já vêm marcadas as obras que pagam nesta periodicidade.">
              <View style={{ gap: esp.sm }}>
                {candidatas.map((o) => {
                  const on = obrasSel.includes(o.id)
                  return (
                    <Pressable
                      key={o.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      onPress={() => {
                        toque()
                        setSelObras(on ? obrasSel.filter((x) => x !== o.id) : [...obrasSel, o.id])
                      }}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md, padding: esp.md, borderRadius: raio.md, borderWidth: 1, borderColor: on ? cor.escuro : cor.borda, backgroundColor: on ? cor.superficieAlt : cor.superficie }}
                    >
                      <Feather name={on ? 'check-square' : 'square'} size={20} color={on ? cor.texto : cor.textoTerc} />
                      <View style={{ flex: 1 }}>
                        <T v="corpoForte" style={{ fontSize: 14 }} numberOfLines={1}>
                          {o.nome}
                        </T>
                        <T v="legenda">Pagamento {o.periodicidade}</T>
                      </View>
                      {o.periodicidade !== per && <Selo tom="alerta">outra periodicidade</Selo>}
                    </Pressable>
                  )
                })}
              </View>
            </Campo>
          </>
        )}

        {etapa === 1 &&
          (isLoading || !prev ? (
            <Carregando />
          ) : (
            <>
              <Cartao escuro style={{ gap: 4 }}>
                <T v="pequeno" cor="#d4d4d8">
                  {prev.rotulo}
                </T>
                <T v="numeroGrande" cor={cor.textoInverso} style={{ fontSize: 30, lineHeight: 36 }}>
                  {brl(total)}
                </T>
                <T v="legenda" cor="#a1a1aa">
                  {linhas.reduce((a, l) => a + l.medicoes, 0)} {linhas.reduce((a, l) => a + l.medicoes, 0) === 1 ? 'medição aprovada' : 'medições aprovadas'} · {funcionarios} {funcionarios === 1 ? 'funcionário' : 'funcionários'}
                </T>
              </Cartao>
              {prev.avisos.pendentes_aprovacao > 0 && (
                <Aviso tom="alerta" icone="clock" titulo={`${prev.avisos.pendentes_aprovacao} ${prev.avisos.pendentes_aprovacao === 1 ? 'medição pendente' : 'medições pendentes'} (${brl(prev.avisos.pendentes_aprovacao_valor)})`}>
                  Não entram neste fechamento. Aprove antes se devem ser pagas agora.
                </Aviso>
              )}
              {prev.avisos.ja_fechadas > 0 && <Aviso tom="neutro" icone="info">{`${prev.avisos.ja_fechadas} ${prev.avisos.ja_fechadas === 1 ? 'medição já está' : 'medições já estão'} em outro fechamento e foram ignoradas.`}</Aviso>}
              {prev.avisos.corrigidas_ou_canceladas > 0 && <Aviso tom="neutro" icone="repeat">{prev.avisos.corrigidas_ou_canceladas === 1 ? '1 medição corrigida ou cancelada não entra no cálculo (vale a substituta).' : `${prev.avisos.corrigidas_ou_canceladas} medições corrigidas ou canceladas não entram no cálculo (vale a substituta).`}</Aviso>}
              {prev.linhas.length === 0 ? (
                <Aviso tom="info" icone="inbox" titulo="Nada a fechar">
                  Não há medições aprovadas em aberto neste período para as obras escolhidas.
                </Aviso>
              ) : (
                <View style={{ gap: esp.sm }}>
                  <T v="legenda">Toque para tirar alguém deste fechamento. As medições ficam para o próximo.</T>
                  {prev.linhas.map((l) => {
                    const fora = excluir.includes(l.chave)
                    return (
                      <Pressable
                        key={l.chave}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: !fora }}
                        onPress={() => {
                          toque()
                          setExcluir(fora ? excluir.filter((x) => x !== l.chave) : [...excluir, l.chave])
                        }}
                      >
                        <Cartao style={{ gap: esp.sm, padding: esp.md + 2, opacity: fora ? 0.5 : 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md }}>
                            <Avatar nome={l.nome} tamanho={36} />
                            <View style={{ flex: 1 }}>
                              <T v="corpoForte" style={{ fontSize: 14 }} numberOfLines={1}>
                                {l.nome}
                              </T>
                              <T v="legenda" numberOfLines={1}>
                                {l.funcao} · {l.obra} · {l.medicoes} {l.medicoes === 1 ? 'medição' : 'medições'}
                              </T>
                            </View>
                            <View style={{ alignItems: 'flex-end', gap: 2 }}>
                              <T v="numero" style={[{ fontSize: 14 }, fora && { textDecorationLine: 'line-through' }]}>
                                {brl(l.valor)}
                              </T>
                              <Feather name={fora ? 'square' : 'check-square'} size={18} color={fora ? cor.textoTerc : cor.texto} />
                            </View>
                          </View>
                          {!fora &&
                            l.servicos.map((s) => (
                              <View key={s.servico} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 48 }}>
                                <T v="legenda" numberOfLines={1} style={{ flex: 1 }}>
                                  {qtd(s.quantidade, s.unidade)} · {s.servico}
                                </T>
                                <T v="legenda">{brl(s.valor)}</T>
                              </View>
                            ))}
                        </Cartao>
                      </Pressable>
                    )
                  })}
                </View>
              )}
            </>
          ))}

        {etapa === 2 && (
          <>
            <Cartao style={{ alignItems: 'center', gap: 6, paddingVertical: esp.xl }}>
              <Feather name="lock" size={28} color={cor.marcaTexto} />
              <T v="titulo" style={{ textAlign: 'center' }}>
                Confirmar fechamento
              </T>
              <T v="pequeno" style={{ textAlign: 'center' }}>
                Serão gerados {linhas.length} {linhas.length === 1 ? 'pagamento pendente' : 'pagamentos pendentes'} para {funcionarios} {funcionarios === 1 ? 'funcionário' : 'funcionários'}, totalizando
              </T>
              <T v="numeroGrande" style={{ fontSize: 32, lineHeight: 38 }}>
                {brl(total)}
              </T>
              <T v="legenda">{periodo.rotulo}</T>
            </Cartao>
            <Aviso tom="info" icone="info" titulo="O que acontece depois">
              Os pagamentos ficam pendentes até você registrar cada um como pago. As medições incluídas deixam de poder ser corrigidas: ajustes entram no próximo período.
            </Aviso>
            <Marcador marcado={ciente} aoMudar={setCiente} rotulo="Revisei os valores" descricao="e quero gerar os pagamentos pendentes deste período." />
          </>
        )}
        <View style={{ height: esp.xl }} />
      </Tela>
      <BarraAcao>
        {etapa > 0 ? <Botao titulo="Voltar" variante="secundario" onPress={() => setEtapa(etapa - 1)} style={{ flex: 1 }} /> : <Botao titulo="Cancelar" variante="secundario" onPress={() => router.back()} style={{ flex: 1 }} />}
        {etapa === 0 && (
          <Botao
            titulo="Revisar valores"
            desabilitado={obrasSel.length === 0}
            onPress={() => {
              setExcluir([])
              setEtapa(1)
            }}
            style={{ flex: 1.6 }}
          />
        )}
        {etapa === 1 && (
          <Botao
            titulo="Continuar"
            desabilitado={!linhas.length}
            onPress={() => {
              setCiente(false)
              setEtapa(2)
            }}
            style={{ flex: 1.6 }}
          />
        )}
        {etapa === 2 && <Botao titulo="Confirmar fechamento" variante="escuro" desabilitado={!ciente} carregando={confirmar.isPending} onPress={() => confirmar.mutate([{ inicio: periodo.inicio, fim: periodo.fim, obra_ids: obrasSel, periodicidade: per, excluir }])} style={{ flex: 1.6 }} />}
      </BarraAcao>
    </View>
  )
}

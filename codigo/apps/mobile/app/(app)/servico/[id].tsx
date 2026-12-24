import * as React from 'react'
import { View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { brl, dataCurta, motivoValido, MOTIVO_MIN, qtd, UNIDADE_LABEL } from '@brain-master/demo'
import { useRepoMutation, useServico } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { Aviso, Botao, Campo, Carregando, Cartao, Entrada, ErroEstado, Folha, GradeIndicadores, Indicador, Progresso, Secao, Selo, T, Tela } from '@/components/ui'
import { ListaMedicoes } from '@/components/domain/listas'
import { lerNumero } from '@/components/domain/acoes'
import { Restrito, usePerfil } from '@/components/domain/acesso'

export default function ServicoDetalhe() {
  return (
    <Restrito area="servicos">
      <Conteudo />
    </Restrito>
  )
}

function Conteudo() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const perfil = usePerfil()
  const { data: s, isLoading, error, refetch } = useServico(id)
  const [reajuste, setReajuste] = React.useState(false)
  const alternar = useRepoMutation('alternarServicoAtivo', { sucesso: (r) => (r.ativo ? 'Serviço reativado' : 'Serviço desativado. Não aceita novas medições.') })
  return (
    <>
      <Stack.Screen options={{ title: 'Serviço' }} />
      <Tela>
        {isLoading ? (
          <Carregando />
        ) : error || !s ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : (
          <>
            <View style={{ gap: 6 }}>
              <T v="legenda">
                {s.categoria} · {s.obra_nome}
              </T>
              <T v="titulo">{s.nome}</T>
              {!s.ativo && <Selo>Inativo</Selo>}
            </View>
            <GradeIndicadores>
              <Indicador rotulo={`Preço pago por ${UNIDADE_LABEL[s.unidade_medida]}`} valor={brl(s.valor_pagamento)} icone="tag" escuro />
              <Indicador rotulo={`Cobrado por ${UNIDADE_LABEL[s.unidade_medida]}`} valor={brl(s.valor_cobranca)} icone="trending-up" />
              <Indicador rotulo="Executado" valor={qtd(s.executado, s.unidade_medida)} dica={s.quantidade_prevista ? `de ${qtd(s.quantidade_prevista, s.unidade_medida)} previstos` : undefined} icone="layers" />
              <Indicador rotulo="Produção paga" valor={brl(s.valor_produzido)} icone="credit-card" />
            </GradeIndicadores>
            {s.quantidade_prevista > 0 && <Progresso valor={(s.executado / s.quantidade_prevista) * 100} cor="#0d9488" rotulo="Executado sobre o previsto" />}

            {perfil === 'GESTOR' && (
              <View style={{ flexDirection: 'row', gap: esp.md }}>
                <Botao titulo="Reajustar preço" icone="edit-3" variante="escuro" onPress={() => setReajuste(true)} style={{ flex: 1.3 }} />
                <Botao titulo={s.ativo ? 'Desativar' : 'Reativar'} variante="secundario" carregando={alternar.isPending} onPress={() => alternar.mutate([s.id])} style={{ flex: 1 }} />
              </View>
            )}

            <Secao titulo="Histórico de preços">
              <Cartao style={{ gap: esp.lg }}>
                {s.precos.map((p, i) => (
                  <View key={p.id} style={{ flexDirection: 'row', gap: esp.md }}>
                    <View style={{ width: 12, alignItems: 'center' }}>
                      <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 5, backgroundColor: i === 0 ? cor.marca : cor.bordaForte }} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <T v="corpoForte" style={{ fontSize: 14 }}>
                          {brl(p.valor_pagamento)}/{UNIDADE_LABEL[s.unidade_medida]}
                        </T>
                        {i === 0 && <Selo tom="sucesso">Vigente</Selo>}
                      </View>
                      <T v="legenda">
                        Desde {dataCurta(p.vigente_desde)} · {p.alterado_por_nome}
                      </T>
                      <T v="pequeno">{p.motivo}</T>
                    </View>
                  </View>
                ))}
              </Cartao>
            </Secao>

            {s.por_preco.length > 1 && (
              <Secao titulo="Medições por preço aplicado">
                <Aviso tom="info" icone="info">
                  Cada medição guarda o preço da data em que foi registrada. Reajustes não alteram medições anteriores.
                </Aviso>
                <Cartao style={{ gap: esp.md }}>
                  {s.por_preco.map((p) => (
                    <View key={p.valor_unitario} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <T v="pequeno">
                        {brl(p.valor_unitario)}/{UNIDADE_LABEL[s.unidade_medida]} · {p.medicoes} medições
                      </T>
                      <T v="numero" style={{ fontSize: 14 }}>
                        {brl(p.valor)}
                      </T>
                    </View>
                  ))}
                </Cartao>
              </Secao>
            )}

            <Secao titulo="Últimas medições">
              <ListaMedicoes itens={s.ultimas} mostrarFuncionario />
            </Secao>
            <Botao titulo="Ver a obra" variante="fantasma" icone="briefcase" onPress={() => router.push(`/obra/${s.obra_id}`)} />

            <Reajuste aberta={reajuste} aoFechar={() => setReajuste(false)} id={s.id} atual={s.valor_pagamento} cobranca={s.valor_cobranca} unidade={UNIDADE_LABEL[s.unidade_medida]} />
          </>
        )}
      </Tela>
    </>
  )
}

function Reajuste({ aberta, aoFechar, id, atual, cobranca, unidade }: { aberta: boolean; aoFechar: () => void; id: string; atual: number; cobranca: number; unidade: string }) {
  const [valor, setValor] = React.useState('')
  const [valorCobranca, setValorCobranca] = React.useState('')
  const [motivo, setMotivo] = React.useState('')
  const [tentou, setTentou] = React.useState(false)
  const alterar = useRepoMutation('alterarPreco', { sucesso: 'Preço reajustado. Vale para as próximas medições.', onSuccess: aoFechar })
  React.useEffect(() => {
    if (aberta) {
      setValor(String(atual).replace('.', ','))
      setValorCobranca(String(cobranca).replace('.', ','))
      setMotivo('')
      setTentou(false)
    }
  }, [aberta, atual, cobranca])
  const v = lerNumero(valor)
  const erros = { valor: !(v > 0) ? 'Informe um preço válido.' : undefined, motivo: !motivoValido(motivo) ? `Descreva o motivo (mínimo ${MOTIVO_MIN} caracteres).` : undefined }
  const variacao = v > 0 ? ((v - atual) / atual) * 100 : 0
  return (
    <Folha
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Reajustar preço"
      descricao={`Atual: ${brl(atual)}/${unidade}`}
      rodape={
        <>
          <Botao titulo="Cancelar" variante="secundario" onPress={aoFechar} style={{ flex: 1 }} />
          <Botao
            titulo="Salvar reajuste"
            variante="escuro"
            carregando={alterar.isPending}
            style={{ flex: 1.4 }}
            onPress={() => {
              setTentou(true)
              if (Object.values(erros).some(Boolean)) return
              alterar.mutate([id, { valor_pagamento: v, valor_cobranca: lerNumero(valorCobranca) || cobranca, motivo }])
            }}
          />
        </>
      }
    >
      <Aviso tom="alerta" icone="clock" titulo="Não é retroativo">
        O novo preço vale só para medições registradas a partir de agora. As anteriores mantêm o preço da data.
      </Aviso>
      <Campo rotulo={`Novo preço pago (por ${unidade})`} obrigatorio erro={tentou ? erros.valor : undefined} dica={v > 0 && v !== atual ? `${variacao > 0 ? '+' : ''}${variacao.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% em relação ao atual` : undefined}>
        <Entrada value={valor} onChangeText={setValor} keyboardType="decimal-pad" prefixo="R$" erro={tentou && !!erros.valor} accessibilityLabel="Novo preço pago" />
      </Campo>
      <Campo rotulo={`Preço cobrado do cliente (por ${unidade})`}>
        <Entrada value={valorCobranca} onChangeText={setValorCobranca} keyboardType="decimal-pad" prefixo="R$" accessibilityLabel="Preço cobrado do cliente" />
      </Campo>
      <Campo rotulo="Motivo do reajuste" obrigatorio erro={tentou ? erros.motivo : undefined}>
        <Entrada value={motivo} onChangeText={setMotivo} multiline placeholder="Ex.: dissídio da categoria" erro={tentou && !!erros.motivo} accessibilityLabel="Motivo do reajuste" />
      </Campo>
    </Folha>
  )
}

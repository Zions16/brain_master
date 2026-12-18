import * as React from 'react'
import { Share, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { brl, dataCurta, qtd, TIPO_PAGAMENTO_LABEL } from '@brain-master/demo'
import { useFuncionario, useRepoMutation } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { Avatar, Aviso, Botao, Carregando, Cartao, ErroEstado, GradeIndicadores, GraficoColunas, Indicador, ItemLista, Pares, Ranking, Secao, Chips, Selo, T, Tela } from '@/components/ui'
import { ListaMedicoes, PagamentoItem } from '@/components/domain/listas'
import { Restrito, usePerfil } from '@/components/domain/acesso'

import { MODO_DEMONSTRACAO } from '@/data'
import { EquipeReal } from '@/components/domain/EquipeReal'

export default function FuncionarioDetalhe() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return MODO_DEMONSTRACAO ? <FuncionarioDetalheDemo /> : <EquipeReal id={id} />
}

function FuncionarioDetalheDemo() {
  return (
    <Restrito area="funcionarios">
      <Conteudo />
    </Restrito>
  )
}

function Conteudo() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const perfil = usePerfil()
  const { data: f, isLoading, error, refetch } = useFuncionario(id)
  const [aba, setAba] = React.useState<'producao' | 'medicoes' | 'pagamentos' | 'dados'>('producao')
  const alternar = useRepoMutation('salvarFuncionario', { sucesso: (r) => (r.ativo ? `${r.nome} reativado(a)` : `${r.nome} desativado(a). O histórico continua disponível.`) })
  const gestor = perfil === 'GESTOR'

  return (
    <>
      <Stack.Screen options={{ title: f ? f.nome.split(' ')[0] : 'Funcionário' }} />
      <Tela>
        {isLoading ? (
          <Carregando />
        ) : error || !f ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md }}>
              <Avatar nome={f.nome} tamanho={60} />
              <View style={{ flex: 1, gap: 4 }}>
                <T v="titulo">{f.nome}</T>
                <T v="pequeno">
                  {f.funcao} · {TIPO_PAGAMENTO_LABEL[f.tipo_pagamento]}
                </T>
                {f.ativo ? <Selo tom="sucesso" icone="check">Ativo</Selo> : <Selo icone="pause">Inativo</Selo>}
              </View>
            </View>
            <GradeIndicadores>
              <Indicador rotulo="A receber" valor={brl(f.em_aberto + f.pagamento_pendente)} dica={`${brl(f.pagamento_pendente)} já fechado`} icone="credit-card" escuro />
              <Indicador rotulo="Produção no mês" valor={brl(f.producao_mes)} icone="trending-up" />
              <Indicador rotulo="Aguardando aprovação" valor={brl(f.pendente_aprovacao)} icone="clock" />
              <Indicador rotulo="Recebido" valor={brl(f.recebido)} icone="check-circle" />
            </GradeIndicadores>
            <Chips
              valor={aba}
              aoMudar={setAba}
              opcoes={[
                { valor: 'producao', rotulo: 'Produção' },
                { valor: 'medicoes', rotulo: 'Medições' },
                { valor: 'pagamentos', rotulo: 'Pagamentos' },
                { valor: 'dados', rotulo: 'Dados' },
              ]}
            />
            {aba === 'producao' && (
              <>
                <Secao titulo="Por semana">
                  <Cartao>
                    <GraficoColunas dados={f.serie.map((s) => ({ rotulo: s.rotulo, valor: s.valor }))} />
                  </Cartao>
                </Secao>
                <Secao titulo="Por serviço">
                  <Cartao>
                    <Ranking itens={f.por_servico.map((s) => ({ rotulo: s.servico, valor: s.valor, detalhe: qtd(Math.round(s.quantidade * 100) / 100, s.unidade) }))} />
                  </Cartao>
                </Secao>
              </>
            )}
            {aba === 'medicoes' && <ListaMedicoes itens={f.medicoes.slice(0, 30)} mostrarFuncionario={false} />}
            {aba === 'pagamentos' && (
              <Cartao style={{ padding: 0, overflow: 'hidden' }}>
                {f.pagamentos.length === 0 ? (
                  <T v="pequeno" style={{ padding: esp.lg }}>
                    Nenhum pagamento ainda.
                  </T>
                ) : (
                  f.pagamentos.map((p, i) => <PagamentoItem key={p.id} p={p} mostrarFuncionario={false} primeiro={i === 0} />)
                )}
              </Cartao>
            )}
            {aba === 'dados' && (
              <>
                <Cartao style={{ paddingVertical: esp.xs }}>
                  <Pares
                    itens={[
                      { rotulo: 'Função', valor: f.funcao },
                      { rotulo: 'Telefone', valor: f.telefone },
                      { rotulo: 'CPF', valor: f.cpf_final },
                      { rotulo: 'Admissão', valor: dataCurta(f.admissao) },
                      { rotulo: 'Forma de pagamento', valor: TIPO_PAGAMENTO_LABEL[f.tipo_pagamento] },
                    ]}
                  />
                </Cartao>
                <Secao titulo="Obras">
                  <Cartao style={{ padding: 0, overflow: 'hidden' }}>
                    {f.obras.map((o, i) => (
                      <ItemLista key={o.id} primeiro={i === 0} icone="briefcase" titulo={o.nome} descricao={o.codigo} onPress={() => router.push(`/obra/${o.id}`)} />
                    ))}
                  </Cartao>
                </Secao>
                {gestor && (
                  <Secao titulo="Acesso ao app">
                    <Cartao style={{ gap: esp.md }}>
                      <T v="pequeno">O funcionário entra com este código e vê apenas a própria produção e os próprios pagamentos.</T>
                      <T v="numeroGrande" style={{ letterSpacing: 2 }} selectable>
                        {f.token_acesso}
                      </T>
                      <Botao titulo="Compartilhar código" icone="share-2" variante="secundario" onPress={() => Share.share({ message: `Seu código de acesso ao Brain Master: ${f.token_acesso}` })} />
                    </Cartao>
                  </Secao>
                )}
                {gestor && (
                  <>
                    <Aviso tom="neutro" icone="info">
                      Desativar não apaga o funcionário: medições e pagamentos continuam no histórico.
                    </Aviso>
                    <Botao
                      titulo={f.ativo ? 'Desativar funcionário' : 'Reativar funcionário'}
                      variante={f.ativo ? 'fantasma' : 'escuro'}
                      carregando={alternar.isPending}
                      onPress={() => alternar.mutate([{ id: f.id, nome: f.nome, funcao: f.funcao, telefone: f.telefone, obra_ids: f.obra_ids, tipo_pagamento: f.tipo_pagamento, ativo: !f.ativo }])}
                    />
                  </>
                )}
              </>
            )}
            <T v="legenda" cor={cor.textoTerc} style={{ textAlign: 'center' }}>
              Dados fictícios de demonstração.
            </T>
          </>
        )}
      </Tela>
    </>
  )
}

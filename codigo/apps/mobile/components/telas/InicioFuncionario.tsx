import { PessoalApi } from '@/components/domain/PessoalApi'
import { MODO_DEMONSTRACAO } from '@/data'
import * as React from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { brl, primeiroNome, qtd } from '@brain-master/demo'
import { useFuncionario } from '@/data/hooks'
import { useSessao } from '@/lib/sessao'
import { cor, esp } from '@/constants/theme'
import { Aviso, Cabecalho, Carregando, Cartao, ErroEstado, GradeIndicadores, GraficoColunas, Indicador, Ranking, Secao, T, Tela } from '@/components/ui'
import { ListaMedicoes } from '@/components/domain/listas'
import { saudacao } from './InicioGestor'

export function InicioFuncionario() {
  return MODO_DEMONSTRACAO ? <Demo /> : <PessoalApi />
}

function Demo() {
  const u = useSessao((s) => s.usuario)
  const { data: f, isLoading, error, refetch } = useFuncionario(u?.id ?? '')
  return (
    <Tela abas>
      <Cabecalho titulo={`${saudacao()}, ${primeiroNome(u?.nome ?? '')}`} subtitulo="Sua produção e seus pagamentos" />
      {isLoading ? (
        <Carregando />
      ) : error || !f ? (
        <ErroEstado erro={error} aoTentar={refetch} />
      ) : (
        <>
          <Cartao escuro style={{ gap: 6, borderTopWidth: 3, borderTopColor: cor.marca }}>
            <T v="pequeno" cor="#d4d4d8">
              A receber
            </T>
            <T v="numeroGrande" cor={cor.textoInverso} style={{ fontSize: 34, lineHeight: 40 }}>
              {brl(f.em_aberto + f.pagamento_pendente)}
            </T>
            <T v="legenda" cor="#a1a1aa">
              {brl(f.pagamento_pendente)} já fechado para pagamento · {brl(f.em_aberto)} aprovado aguardando o fechamento
            </T>
          </Cartao>
          <GradeIndicadores>
            <Indicador rotulo="Produção no mês" valor={brl(f.producao_mes)} icone="trending-up" />
            <Indicador rotulo="Aguardando aprovação" valor={brl(f.pendente_aprovacao)} dica="entra depois que o gestor aprovar" icone="clock" />
            <Indicador rotulo="Já recebido" valor={brl(f.recebido)} icone="check-circle" onPress={() => router.push('/pagamentos')} />
            <Indicador rotulo="Obras" valor={String(f.obras.length)} dica={f.obras.map((o) => o.nome).join(', ')} icone="briefcase" />
          </GradeIndicadores>
          <Aviso tom="neutro" icone="shield">
            Você vê somente os seus dados. Se algum valor parecer errado, fale com o engenheiro da obra: a correção fica registrada com o motivo.
          </Aviso>
          <Secao titulo="Sua produção semanal">
            <Cartao>
              <GraficoColunas dados={f.serie.map((s) => ({ rotulo: s.rotulo, valor: s.valor }))} />
            </Cartao>
          </Secao>
          <Secao titulo="Por serviço">
            <Cartao>
              <Ranking itens={f.por_servico.map((s) => ({ rotulo: s.servico, valor: s.valor, detalhe: qtd(Math.round(s.quantidade * 100) / 100, s.unidade) }))} />
            </Cartao>
          </Secao>
          <Secao titulo="Últimas medições" acao="Todas" aoAcionar={() => router.push('/medicoes')}>
            <ListaMedicoes itens={f.medicoes.slice(0, 6)} mostrarFuncionario={false} />
          </Secao>
          <View style={{ height: esp.sm }} />
        </>
      )}
    </Tela>
  )
}

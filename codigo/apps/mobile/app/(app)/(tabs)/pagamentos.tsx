import { periodoLote } from '@brain-master/api-client'
import { RevisaoApi } from '@/components/domain/RevisaoApi'
import { FechamentoApi } from '@/components/domain/FechamentoApi'
import { PessoalApi } from '@/components/domain/PessoalApi'
import * as React from 'react'
import { View } from 'react-native'
import { brl, dataCurta, rotuloCurtoPeriodo, type Pagamento } from '@brain-master/demo'
import { usePagamentos, useRepoMutation } from '@/data/hooks'
import { esp } from '@/constants/theme'
import { useSessao } from '@/lib/sessao'
import { Aviso, Botao, Cabecalho, Carregando, Cartao, ErroEstado, Folha, Pares, Segmentado, T, Tela, Vazio } from '@/components/ui'
import { PagamentoItem } from '@/components/domain/listas'
import { MotivoFolha, PagarFolha } from '@/components/domain/acoes'
import { SeloPagamento } from '@/components/domain/status'
import { Restrito, usePerfil } from '@/components/domain/acesso'

type Linha = Pagamento & { funcionario_nome: string; funcionario_funcao: string; obra_nome: string; pago_por_nome: string; fechamento_codigo?: string }

import { MODO_DEMONSTRACAO } from '@/data'
import { useHistoricoFolha } from '@/data/hooks'

function Historico() {
  const [pagina, definir] = React.useState(1)
  const { data, isLoading, error, refetch } = useHistoricoFolha(pagina)
  return <Tela abas>
    <Cabecalho titulo="Histórico da folha" subtitulo="O fechamento não confirma a transferência bancária." />
    <FechamentoApi aoFechar={() => definir(1)} />
    {isLoading && <Carregando />}
    {error && <ErroEstado erro={error} aoTentar={refetch} />}
    {data?.lotes.length === 0 && <Vazio icone="credit-card" titulo="Nenhum lote encontrado" />}
    {data?.lotes.map(l => <Cartao key={l.id}>
      <T>{periodoLote(l)} · Lote {l.id.slice(0, 8)}</T>
      <T v="legenda">{l.banco_ispb ? 'ISPB ' + l.banco_ispb : 'Banco não selecionado'}</T>
      <T>Total bruto {brl(Number(l.total_bruto))}</T>
      <RevisaoApi id={l.id} />
    </Cartao>)}
    <T v="legenda">Página {pagina}</T>
    {pagina > 1 && <Botao titulo="Anterior" variante="secundario" onPress={() => definir(pagina - 1)} />}
    {data?.tem_mais && <Botao titulo="Próxima" onPress={() => definir(pagina + 1)} />}
  </Tela>
}

export default function Pagamentos() {
  const perfil = usePerfil()
  const usuario = useSessao(s => s.usuario)
  if (!MODO_DEMONSTRACAO && perfil === 'FUNCIONARIO') return <PessoalApi aba="pagamentos" />
  const historico = !MODO_DEMONSTRACAO && (perfil === 'GESTOR' || perfil === 'FINANCEIRO')
  return (
    <Restrito area="pagamentos">
      {historico ? <Historico key={usuario?.empresa_id+':'+usuario?.id+':'+perfil} /> : <Lista />}
    </Restrito>
  )
}

function Lista() {
  const perfil = usePerfil()
  const u = useSessao((s) => s.usuario)
  const funcionario = perfil === 'FUNCIONARIO'
  const { data, isLoading, error, refetch } = usePagamentos(funcionario ? { funcionario_id: u?.id } : {})
  const [aba, setAba] = React.useState<Pagamento['status']>(funcionario ? 'realizado' : 'pendente')
  const [aberto, setAberto] = React.useState<Linha | null>(null)
  const [detalhe, setDetalhe] = React.useState(false)
  const [pagando, setPagando] = React.useState(false)
  const [cancelando, setCancelando] = React.useState(false)
  const cancelar = useRepoMutation('cancelarPagamento', {
    sucesso: 'Pagamento cancelado. As medições voltam para o próximo fechamento.',
    onSuccess: () => {
      setCancelando(false)
    },
  })
  // o iOS não abre um modal enquanto outro ainda está fechando
  function trocarPara(abrir: (v: boolean) => void) {
    setDetalhe(false)
    setTimeout(() => abrir(true), 380)
  }
  const lista = (data ?? []).filter((p) => p.status === aba)
  const conta = (s: Pagamento['status']) => (data ?? []).filter((p) => p.status === s).length
  const soma = lista.reduce((a, p) => a + p.valor_total, 0)

  return (
    <Tela abas>
      <Cabecalho voltar={perfil === 'GESTOR'} titulo={funcionario ? 'Meus pagamentos' : 'Pagamentos'} subtitulo={funcionario ? 'O que já recebeu e o que está para receber' : 'Gerados nos fechamentos de período'} />
      <Segmentado
        valor={aba}
        aoMudar={setAba}
        opcoes={[
          { valor: 'pendente', rotulo: 'Pendentes', contagem: conta('pendente') },
          { valor: 'realizado', rotulo: 'Pagos', contagem: conta('realizado') },
          { valor: 'cancelado', rotulo: 'Cancelados', contagem: conta('cancelado') },
        ]}
      />
      {isLoading ? (
        <Carregando />
      ) : error ? (
        <ErroEstado erro={error} aoTentar={refetch} />
      ) : lista.length === 0 ? (
        <Vazio icone="credit-card" titulo="Nada por aqui" descricao={aba === 'pendente' ? 'Pagamentos pendentes aparecem depois de um fechamento de período.' : undefined} />
      ) : (
        <>
          <T v="legenda">
            {lista.length} {lista.length === 1 ? 'pagamento' : 'pagamentos'} · {brl(soma)}
          </T>
          <Cartao style={{ padding: 0, overflow: 'hidden' }}>
            {lista.map((p, i) => (
              <PagamentoItem key={p.id} p={p} primeiro={i === 0} mostrarFuncionario={!funcionario} onPress={() => {
                  setAberto(p)
                  setDetalhe(true)
                }} />
            ))}
          </Cartao>
        </>
      )}

      <Folha
        aberta={detalhe}
        aoFechar={() => setDetalhe(false)}
        titulo={aberto ? brl(aberto.valor_total) : ''}
        descricao={aberto ? `${aberto.funcionario_nome} · ${aberto.obra_nome}` : undefined}
        rodape={
          aberto?.status === 'pendente' && !funcionario ? (
            <>
              <Botao titulo="Cancelar" variante="secundario" onPress={() => trocarPara(setCancelando)} style={{ flex: 1 }} />
              <Botao titulo="Registrar pagamento" variante="sucesso" icone="check" onPress={() => trocarPara(setPagando)} style={{ flex: 1.6 }} />
            </>
          ) : undefined
        }
      >
        {aberto && (
          <>
            <SeloPagamento status={aberto.status} />
            <Pares
              itens={[
                { rotulo: 'Período', valor: rotuloCurtoPeriodo(aberto.periodo_inicio, aberto.periodo_fim) },
                { rotulo: 'Medições incluídas', valor: String(aberto.total_medicoes) },
                aberto.fechamento_codigo ? { rotulo: 'Fechamento', valor: aberto.fechamento_codigo } : null,
                aberto.data_pagamento ? { rotulo: 'Pago em', valor: dataCurta(aberto.data_pagamento) } : null,
                aberto.forma_pagamento ? { rotulo: 'Forma', valor: aberto.forma_pagamento } : null,
                aberto.pago_por_nome ? { rotulo: 'Registrado por', valor: aberto.pago_por_nome } : null,
                aberto.observacao ? { rotulo: 'Observação', valor: aberto.observacao } : null,
              ]}
            />
            {aberto.status === 'realizado' && (
              <Aviso tom="neutro" icone="lock">
                Pagamento realizado não pode ser alterado. Diferenças entram como ajuste no próximo período.
              </Aviso>
            )}
            {aberto.status === 'pendente' && funcionario && <Aviso tom="info">Este valor já foi fechado e aguarda o pagamento pela empresa.</Aviso>}
          </>
        )}
      </Folha>
      {aberto && (
        <PagarFolha
          pagamento={aberto}
          aberta={pagando}
          aoFechar={() => setPagando(false)}
        />
      )}
      {aberto && (
        <MotivoFolha
          aberta={cancelando}
          aoFechar={() => setCancelando(false)}
          titulo="Cancelar pagamento pendente"
          descricao="As medições deste pagamento voltam a ficar em aberto e entram no próximo fechamento."
          rotuloBotao="Cancelar pagamento"
          carregando={cancelar.isPending}
          aoConfirmar={(motivo) => cancelar.mutate([aberto.id, motivo])}
        />
      )}
      <View style={{ height: esp.sm }} />
    </Tela>
  )
}

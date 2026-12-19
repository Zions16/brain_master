import { usePessoal } from '@/data/pessoal-api'
import { reaisPessoais, mesVizinho } from '@brain-master/api-client'
import { Botao, Cartao, T, Tela, Cabecalho } from '@/components/ui'
const data = (v: string) => v.split('-').reverse().join('/')
export function PessoalApi({ aba = 'resumo' }: { aba?: 'resumo' | 'medicoes' | 'pagamentos' }) {
  const { mes, trocar, consulta: q, atual } = usePessoal()
  const d = q.data
  const titulo =
    aba === 'medicoes'
      ? 'Minhas medições'
      : aba === 'pagamentos'
        ? 'Meus pagamentos'
        : 'Minha produção'
  return (
    <Tela abas>
      <Cabecalho titulo={titulo} />
      <Botao
        titulo="Mês anterior"
        desabilitado={mes === '1000-01'}
        onPress={() => trocar(mesVizinho(mes, -1))}
      />
      <T>{mes.split('-').reverse().join('/')}</T>
      <Botao
        titulo="Próximo mês"
        desabilitado={mes >= atual}
        onPress={() => trocar(mesVizinho(mes, 1))}
      />
      {q.error ? (
        <Botao titulo="Falha ao carregar. Tentar novamente" onPress={() => q.refetch()} />
      ) : q.isLoading ? (
        <T>Carregando produção…</T>
      ) : !d ? (
        <T>Acesso exclusivo do funcionário.</T>
      ) : (
        <>
          {aba !== 'pagamentos' && (
            <>
              <Cartao>
                <T>Produção aprovada · {reaisPessoais(d.aprovado)}</T>
                <T>Aguardando aprovação · {reaisPessoais(d.pendente)}</T>
                <T>Os valores de produção são brutos.</T>
              </Cartao>
              <T>Medições do mês</T>
              {!d.medicoes.length && <T>Nenhuma medição neste mês.</T>}
              {d.medicoes.map((m) => (
                <Cartao key={m.id}>
                  <T>
                    {m.obra} · {data(m.data)}
                  </T>
                  <T>
                    {m.servico} · {m.quantidade.replace(/\.?0+$/, '').replace('.', ',')} {m.unidade}
                  </T>
                  <T>
                    {m.status === 'ativa'
                      ? 'Aprovada'
                      : m.status === 'pendente_aprovacao'
                        ? 'Aguardando aprovação'
                        : m.status}{' '}
                    · {reaisPessoais(m.valor)}
                  </T>
                </Cartao>
              ))}
            </>
          )}
          {aba !== 'medicoes' && (
            <>
              <T>Pagamentos com período encerrado no mês</T>
              {!d.pagamentos.length && <T>Nenhum pagamento para este período.</T>}
              {d.pagamentos.map((p) => (
                <Cartao key={p.id}>
                  <T>
                    {p.obra} · {data(p.periodo_inicio)} a {data(p.periodo_fim)}
                  </T>
                  <T>Valor bruto · {reaisPessoais(p.valor)}</T>
                  <T>
                    {p.status === 'realizado' ? 'Realizado' : 'Pendente'}{' '}
                    {p.data_pagamento && data(p.data_pagamento)}
                  </T>
                </Cartao>
              ))}
            </>
          )}
        </>
      )}
    </Tela>
  )
}

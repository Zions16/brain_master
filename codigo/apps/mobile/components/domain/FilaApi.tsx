import { useFila } from '@/data/aprovacoes-api'
import { Tela, Cabecalho, T, Cartao, Botao, Campo, Entrada } from '@/components/ui'
export function FilaApi() {
  const a = useFila()
  const ocupado = a.salvar.isPending
  const rejeitar = a.acao === 'rejeitar'
  function botao(titulo: string, acao: () => void) {
    return <Botao titulo={titulo} desabilitado={ocupado} onPress={acao} />
  }
  return (
    <Tela abas>
      <Cabecalho titulo="Aprovações" />
      {!a.gestor ? (
        <T>Acesso exclusivo do gestor.</T>
      ) : a.fila.error ? (
        botao('Falha ao carregar. Tentar novamente', () => a.fila.refetch())
      ) : a.fila.isLoading ? (
        <T>Carregando…</T>
      ) : (
        <>
          {a.salvar.isSuccess && <T>{rejeitar ? 'Medição rejeitada.' : 'Medição aprovada.'}</T>}
          {a.fila.data?.length === 0 && <T>Nenhuma medição pendente.</T>}
          {a.fila.data?.map((m) => (
            <Cartao key={m.id}>
              <T>
                {m.obra.nome} · {m.funcionario?.nome}
              </T>
              <T>
                {m.data.split('-').reverse().join('/')} · {m.servico?.nome}
              </T>
              <T>
                {String(m.quantidade).replace('.', ',')} {m.servico?.unidade_medida} · R${' '}
                {Number(m.valor_calculado).toFixed(2).replace('.', ',')}
              </T>
              {a.id === m.id ? (
                <>
                  {rejeitar ? (
                    <Campo rotulo="Motivo da rejeição">
                      <Entrada
                        value={a.motivo}
                        onChangeText={a.escrever}
                        editable={!ocupado}
                        maxLength={500}
                      />
                    </Campo>
                  ) : (
                    <T>Incluir esta medição na produção aprovada?</T>
                  )}
                  {a.salvar.error && <T>{a.salvar.error.message}</T>}
                  {botao(rejeitar ? 'Confirmar rejeição' : 'Confirmar aprovação', a.confirmar)}
                  {botao('Cancelar', () => a.abrir('', 'aprovar'))}
                </>
              ) : (
                <>
                  {botao('Aprovar', () => a.abrir(m.id, 'aprovar'))}
                  {botao('Rejeitar', () => a.abrir(m.id, 'rejeitar'))}
                </>
              )}
            </Cartao>
          ))}
        </>
      )}
    </Tela>
  )
}

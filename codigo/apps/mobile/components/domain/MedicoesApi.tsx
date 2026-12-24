import { resumoEvento } from '@brain-master/api-client'
import { useMedidas } from '@/data/medicoes-api'
import {
  Tela,
  Cabecalho,
  Cartao,
  Campo,
  Entrada,
  Seletor,
  Botao,
  T,
  Aviso,
  Carregando,
} from '@/components/ui'
export function MedicoesApi({ inicial = '', nova = false }: { inicial?: string; nova?: boolean }) {
  const a = useMedidas(inicial)
  const c = a.campos
  const ocupado = a.salvar.isPending || a.corrigir.isPending
  const desabilitado =
    ocupado ||
    !a.pessoas.some((p) => p.id === c.funcionario_id) ||
    !a.itens.some((s) => s.id === c.servico_id)
  const servicos = a.itens.map((s) => ({ ...s, nome: s.nome + ' · ' + s.unidade_medida }))
  function selecao(
    titulo: string,
    valor: string,
    dados: { id: string; nome: string }[],
    mudar: (v: string) => void
  ) {
    return (
      <Campo rotulo={titulo}>
        <Seletor
          desabilitado={ocupado}
          titulo={titulo}
          valor={valor}
          aoMudar={mudar}
          opcoes={dados.map((d) => ({ valor: d.id, rotulo: d.nome }))}
        />
      </Campo>
    )
  }
  function entrada(titulo: string, k: 'data' | 'quantidade' | 'observacao') {
    return (
      <Campo rotulo={titulo}>
        <Entrada
          accessibilityLabel={titulo}
          editable={!ocupado}
          maxLength={500}
          keyboardType={k === 'quantidade' ? 'decimal-pad' : 'default'}
          value={c[k]}
          onChangeText={(v) => a.campo(k, v)}
        />
      </Campo>
    )
  }
  return (
    <Tela abas={!nova}>
      <Cabecalho titulo="Medições" voltar={nova} />
      {!a.acesso ? (
        <T>Sem acesso às medições.</T>
      ) : (
        <>
          {selecao('Obra', a.obra, a.obras.data ?? [], a.trocar)}
          {a.falha ? (
            <Botao
              titulo="Falha ao carregar. Tentar novamente"
              onPress={() => a.falha?.refetch()}
            />
          ) : a.carregando ? (
            <Carregando />
          ) : !a.obra ? (
            <T>Selecione uma obra disponível.</T>
          ) : (
            <>
              {a.registrar && (
                <Cartao>
                  <T>Nova medição</T>
                  {!a.pessoas.length || !servicos.length ? (
                    <T>É necessário ter funcionário vinculado e serviço ativo nesta obra.</T>
                  ) : (
                    <>
                      {selecao('Funcionário', c.funcionario_id, a.pessoas, (v) =>
                        a.campo('funcionario_id', v)
                      )}
                      {selecao('Serviço', c.servico_id, servicos, (v) => a.campo('servico_id', v))}
                      {entrada('Data da produção (AAAA-MM-DD)', 'data')}
                      {entrada('Quantidade', 'quantidade')}
                      {entrada('Observação (opcional)', 'observacao')}
                      <Botao
                        titulo="Registrar medição"
                        desabilitado={desabilitado}
                        onPress={a.enviar}
                      />
                      {a.salvar.error && <Aviso>{a.salvar.error.message}</Aviso>}
                      {a.salvar.isSuccess && <Aviso>{a.aviso}</Aviso>}
                    </>
                  )}
                </Cartao>
              )}
              <T>Lançamentos da obra</T>
              {a.lista.data?.length === 0 && <T>Nenhuma medição registrada.</T>}
              {a.lista.data?.map((m) => (
                <Cartao key={m.id}>
                  <T>
                    {m.funcionario?.nome} · {m.servico?.nome}
                  </T>
                  <T>
                    {m.data.split('-').reverse().join('/')} ·{' '}
                    {String(m.quantidade).replace('.', ',')} {m.servico?.unidade_medida}
                  </T>
                  <T>
                    {m.status === 'pendente_aprovacao'
                      ? 'Aguardando aprovação'
                      : m.status.replace(/_/g, ' ')}{' '}
                    · R$ {Number(m.valor_calculado).toFixed(2).replace('.', ',')}
                  </T>
                  {a.registrar &&
                    (a.id !== m.id ? (
                      <Botao
                        titulo="Histórico e correção"
                        desabilitado={ocupado}
                        onPress={() => a.selecionar(m.id)}
                      />
                    ) : (
                      <>
                        {a.corrigir.isSuccess && <T>Correção enviada para aprovação.</T>}
                        {a.historico.isLoading && <T>Carregando histórico…</T>}
                        {a.historico.error && (
                          <Botao
                            titulo="Tentar carregar histórico"
                            onPress={() => a.historico.refetch()}
                          />
                        )}
                        {a.historico.data?.length === 0 && <T>Sem alterações anteriores.</T>}
                        {a.historico.data?.map((e) => (
                          <Cartao key={e.id}>
                            <T>{resumoEvento(e)}</T>
                            <T>{e.motivo}</T>
                            <T>
                              {e.alterado_por_usuario?.nome} ·{' '}
                              {new Date(e.data_alteracao).toLocaleString('pt-BR')}
                            </T>
                          </Cartao>
                        ))}
                        {['ativa', 'pendente', 'pendente_aprovacao'].includes(m.status) && (
                          <>
                            <T>
                              A versão atual será preservada. A nova quantidade precisará de
                              aprovação.
                            </T>
                            <Campo rotulo="Quantidade corrigida">
                              <Entrada
                                accessibilityLabel="Quantidade corrigida"
                                keyboardType="decimal-pad"
                                editable={!ocupado}
                                value={a.quantidade}
                                onChangeText={a.alterar}
                              />
                            </Campo>
                            <Campo rotulo="Motivo da correção">
                              <Entrada
                                accessibilityLabel="Motivo da correção"
                                maxLength={500}
                                editable={!ocupado}
                                value={a.motivo}
                                onChangeText={a.justificar}
                              />
                            </Campo>
                            {a.corrigir.error && <T>{a.corrigir.error.message}</T>}
                            <Botao
                              titulo="Enviar correção"
                              desabilitado={ocupado}
                              onPress={() => a.corrigir.mutate()}
                            />
                          </>
                        )}
                        <Botao
                          titulo="Fechar histórico"
                          desabilitado={ocupado}
                          onPress={() => a.selecionar('')}
                        />
                      </>
                    ))}
                </Cartao>
              ))}
            </>
          )}
        </>
      )}
    </Tela>
  )
}

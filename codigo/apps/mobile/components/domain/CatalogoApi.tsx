import { useCatalogo } from '@/data/servicos-api'
import { exibirPreco, unidadesServico } from '@brain-master/api-client'
import {
  Botao,
  Campo,
  Entrada,
  Cartao,
  Tela,
  Cabecalho,
  T,
  Seletor,
  Aviso,
  Carregando,
  ErroEstado,
} from '@/components/ui'

export function CatalogoApi() {
  const a = useCatalogo()
  const novo = a.id === 'novo'
  const falha = a.obras.error ? a.obras : a.lista.error ? a.lista : null
  if (!a.acesso)
    return (
      <Tela>
        <Aviso>Sem acesso ao catálogo.</Aviso>
      </Tela>
    )
  if (falha)
    return (
      <Tela>
        <ErroEstado erro={falha.error} aoTentar={() => falha.refetch()} />
      </Tela>
    )
  return (
    <Tela>
      <Cabecalho voltar titulo="Serviços e preços" />
      {a.obras.isLoading ? (
        <Carregando />
      ) : !a.obra ? (
        <Aviso>Nenhuma obra disponível.</Aviso>
      ) : (
        <Campo rotulo="Obra">
          <Seletor
            titulo="Obra"
            desabilitado={a.ocupado}
            valor={a.obra}
            aoMudar={a.trocar}
            opcoes={(a.obras.data ?? []).map((o) => ({ valor: o.id, rotulo: o.nome }))}
          />
        </Campo>
      )}
      {a.lista.isLoading && <Carregando />}
      {!!a.aviso && <Aviso>{a.aviso}</Aviso>}
      {a.id ? (
        <Cartao key={a.id}>
          <T>{novo ? 'Cadastrar serviço' : a.item?.nome}</T>
          {a.gestor && (novo || a.item?.ativo) && (
            <>
              {novo ? (
                <>
                  <Campo rotulo="Nome do serviço">
                    <Entrada
                      accessibilityLabel="Nome do serviço"
                      value={a.nome}
                      onChangeText={a.setNome}
                      maxLength={150}
                    />
                  </Campo>
                  <Campo rotulo="Unidade">
                    <Seletor
                      titulo="Unidade"
                      valor={a.unidade}
                      aoMudar={a.setUnidade}
                      opcoes={unidadesServico.map((v) => ({ valor: v, rotulo: v }))}
                    />
                  </Campo>
                  <Campo rotulo="Tipo de cobrança">
                    <Seletor
                      titulo="Tipo de cobrança"
                      valor={a.tipo}
                      aoMudar={a.setTipo}
                      opcoes={[
                        { valor: 'empreitada', rotulo: 'Empreitada' },
                        { valor: 'diaria', rotulo: 'Diária' },
                      ]}
                    />
                  </Campo>
                </>
              ) : (
                <T v="legenda">Preencha apenas os preços que deseja alterar.</T>
              )}
              <Campo rotulo="Pagamento (R$)">
                <Entrada
                  accessibilityLabel="Pagamento"
                  keyboardType="decimal-pad"
                  value={a.pagamento}
                  onChangeText={a.setPagamento}
                  placeholder={novo ? '0,00' : exibirPreco(a.item?.valor_pagamento)}
                />
              </Campo>
              <Campo rotulo="Cobrança (R$)">
                <Entrada
                  accessibilityLabel="Cobrança"
                  keyboardType="decimal-pad"
                  value={a.cobranca}
                  onChangeText={a.setCobranca}
                  placeholder={novo ? 'Opcional' : exibirPreco(a.item?.valor_cobranca)}
                />
              </Campo>
              {!novo && (
                <Campo rotulo="Motivo do reajuste">
                  <Entrada
                    accessibilityLabel="Motivo do reajuste"
                    value={a.motivo}
                    maxLength={240}
                    onChangeText={a.setMotivo}
                  />
                </Campo>
              )}
              {!!a.erro && <Aviso>{a.erro}</Aviso>}
              <Botao
                titulo={novo ? 'Cadastrar serviço' : 'Salvar reajuste'}
                desabilitado={a.ocupado}
                onPress={a.salvar}
              />
            </>
          )}
          <Botao titulo="Fechar" variante="secundario" desabilitado={a.ocupado} onPress={() => a.abrir('')} />
          {a.financeiro && !!a.item && (
            <>
              <T>Histórico de preços</T>
              {a.historico.isLoading && <Carregando />}
              {a.historico.error && <ErroEstado erro={a.historico.error} aoTentar={a.historico.refetch} />}
              {a.historico.data?.map((h, i) => (
                <Cartao key={i}>
                  <T>
                    {new Date(h.vigente_desde).toLocaleString('pt-BR')} · {h.motivo}
                  </T>
                  <T>Pagamento {exibirPreco(h.valor_pagamento)}</T>
                  <T>Cobrança {exibirPreco(h.valor_cobranca)}</T>
                </Cartao>
              ))}
            </>
          )}
        </Cartao>
      ) : (
        <>
          {a.gestor && !!a.obra && <Botao titulo="Novo serviço" onPress={() => a.abrir('novo')} />}
          {a.lista.data?.length === 0 && <T>Nenhum serviço cadastrado nesta obra.</T>}
          {a.lista.data?.map((s) => (
            <Cartao key={s.id}>
              <T>
                {s.nome} · {s.unidade_medida}
                {s.ativo ? '' : ' · Inativo'}
              </T>
              <T>Pagamento {exibirPreco(s.valor_pagamento)}</T>
              {a.financeiro && (
                <>
                  <T>Cobrança {exibirPreco(s.valor_cobranca)}</T>
                  <Botao
                    titulo={a.gestor && s.ativo ? 'Reajustar e ver histórico' : 'Ver histórico'}
                    variante="secundario"
                    onPress={() => a.abrir(s.id)}
                  />
                </>
              )}
            </Cartao>
          ))}
        </>
      )}
    </Tela>
  )
}

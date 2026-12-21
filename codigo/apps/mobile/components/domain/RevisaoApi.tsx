import { periodoLote } from '@brain-master/api-client'
import { useState } from 'react'
import { useRevisao } from '@/data/revisao-api'
import { reaisPessoais as reais } from '@brain-master/api-client'
import { Botao, Campo, Entrada, Seletor, T, Cartao } from '@/components/ui'
export function RevisaoApi({ id }: { id: string }) {
  const [aberto, abrir] = useState(false)
  return aberto ? (
    <Conferencia id={id} sair={() => abrir(false)} />
  ) : (
    <Botao titulo="Conferir lote" onPress={() => abrir(true)} />
  )
}
function Conferencia({ id, sair }: { id: string; sair: () => void }) {
  const a = useRevisao(id)
  const dados = a.consulta.data
  const resumo = a.resumo
  function conta(pessoa: string | null, valor: string, titulo: string) {
    const opcoes = a.contas(pessoa)
    if (a.aprovado)
      return (
        <T>
          {titulo} · {opcoes.find((o) => o.valor === valor)?.rotulo ?? 'Conta indisponível'}
        </T>
      )
    const c = a.cadastro
    if (c && c.pessoa === pessoa)
      return (
        <>
          <T>{titulo} · Use apenas dados de teste. O cadastro não habilita transferências.</T>
          {!a.fixo && (
            <Campo rotulo="Buscar instituição por nome, código ou ISPB">
              <Entrada
                accessibilityLabel="Buscar instituição por nome, código ou ISPB"
                autoComplete="off"
                editable={!a.ocupado}
                maxLength={80}
                value={c.busca}
                onChangeText={(v) => a.editarConta({ ...c, busca: v, banco_ispb: '' })}
              />
            </Campo>
          )}
          <Campo rotulo="Instituição">
            <Seletor
              titulo="Instituição"
              valor={c.banco_ispb}
              opcoes={a.bancos}
              desabilitado={a.ocupado}
              aoMudar={(v) => a.editarConta({ ...c, banco_ispb: v })}
            />
          </Campo>
          <Campo rotulo="Tipo de conta">
            <Seletor
              titulo="Tipo de conta"
              valor={c.tipo}
              opcoes={[
                { valor: 'corrente' as const, rotulo: 'Corrente' },
                { valor: 'poupanca' as const, rotulo: 'Poupança' },
              ]}
              desabilitado={a.ocupado}
              aoMudar={(v) => a.editarConta({ ...c, tipo: v })}
            />
          </Campo>
          <Campo rotulo="Agência">
            <Entrada
              accessibilityLabel="Agência"
              autoComplete="off"
              editable={!a.ocupado}
              maxLength={8}
              value={c.agencia}
              onChangeText={(v) => a.editarConta({ ...c, agencia: v })}
            />
          </Campo>
          <Campo rotulo="Número da conta">
            <Entrada
              accessibilityLabel="Número da conta"
              autoComplete="off"
              editable={!a.ocupado}
              maxLength={20}
              value={c.numero}
              onChangeText={(v) => a.editarConta({ ...c, numero: v })}
            />
          </Campo>
          <Campo rotulo="Dígito">
            <Entrada
              accessibilityLabel="Dígito"
              autoComplete="off"
              editable={!a.ocupado}
              maxLength={1}
              value={c.digito}
              onChangeText={(v) => a.editarConta({ ...c, digito: v })}
            />
          </Campo>
          <Campo rotulo="Tipo de chave Pix">
            <Seletor
              titulo="Tipo de chave Pix"
              valor={c.tipoPix}
              opcoes={a.tiposPix}
              desabilitado={a.ocupado}
              aoMudar={(tipoPix) => a.editarConta({ ...c, tipoPix, pix: '' })}
            />
          </Campo>
          {c.tipoPix !== 'Sem Pix' && (
            <Campo rotulo="Chave Pix">
              <Entrada
                autoComplete="off"
                autoCapitalize="none"
                editable={!a.ocupado}
                value={c.pix}
                placeholder={c.tipoPix === 'Telefone' ? '+55 com DDD' : 'Sem espaços ou máscara'}
                onChangeText={(pix) => a.editarConta({ ...c, pix })}
              />
            </Campo>
          )}
          {a.erroConta && <T>{a.erroConta}</T>}
          <Botao titulo={'Salvar conta'} desabilitado={a.ocupado} onPress={a.salvarConta} />
          <Botao
            titulo={'Cancelar cadastro'}
            desabilitado={a.ocupado}
            onPress={() => a.editarConta(undefined)}
          />
        </>
      )
    const adicionar = (
      <Botao
        titulo={'Cadastrar ' + titulo.toLowerCase()}
        desabilitado={a.ocupado || !!c}
        onPress={() => a.abrirConta(pessoa)}
      />
    )
    if (!opcoes.length)
      return (
        <>
          <T>{titulo} · Nenhuma conta cadastrada.</T>
          {adicionar}
        </>
      )
    const mudar = (v: string) => a.atualizar(pessoa ?? '', 'conta_id', v)
    return (
      <>
        <Campo rotulo={titulo}>
          <Seletor
            titulo={titulo}
            opcoes={opcoes}
            desabilitado={a.ocupado || !!a.cadastro}
            valor={valor}
            aoMudar={mudar}
          />
        </Campo>
        {adicionar}
      </>
    )
  }
  function campo(pessoa: string, k: 'desconto' | 'adiantamento' | 'motivo', titulo: string) {
    const mudar = (v: string) => a.atualizar(pessoa, k, v)
    return (
      <Campo rotulo={titulo}>
        <Entrada
          accessibilityLabel={titulo}
          editable={!a.ocupado}
          maxLength={k === 'motivo' ? 240 : 16}
          keyboardType={k === 'motivo' ? 'default' : 'decimal-pad'}
          value={a.ajuste(pessoa)[k]}
          onChangeText={mudar}
        />
      </Campo>
    )
  }
  return (
    <Cartao>
      <Botao titulo="Fechar detalhes" desabilitado={a.ocupado || !!a.cadastro} onPress={sair} />
      {a.consulta.error ? (
        <Botao titulo="Tentar carregar novamente" onPress={() => a.consulta.refetch()} />
      ) : !dados ? (
        <T>Carregando lote…</T>
      ) : (
        <>
          <T>
            {a.aprovado ? 'Folha aprovada' : 'Conferência da folha'} · {periodoLote(dados.lote)}
          </T>
          <T>A aprovação registra os valores e não realiza transferências.</T>
          {conta(null, resumo?.origem ?? a.origem, 'Conta da empresa')}
          {dados.lote.previa.funcionarios.map((p) => {
            const pessoa = p.funcionario_id
            const item = resumo?.itens.find((i) => i.funcionario_id === pessoa)
            return (
              <Cartao key={pessoa}>
                <T>
                  {p.nome} · Bruto {reais(p.bruto)}
                </T>
                {conta(pessoa, item?.conta_id ?? a.ajuste(pessoa).conta_id, 'Conta de ' + p.nome)}
                {!a.aprovado && (
                  <>
                    {campo(pessoa, 'desconto', 'Outros descontos (R$)')}
                    {campo(pessoa, 'adiantamento', 'Adiantamento (R$)')}
                    {campo(pessoa, 'motivo', 'Motivo das deduções')}
                  </>
                )}
                {item && (
                  <>
                    <T>
                      Deduções {reais(item.desconto)} · Adiantamento incluído{' '}
                      {reais(item.adiantamento ?? '0.00')}
                    </T>
                    {!!item.motivo && <T>{item.motivo}</T>}
                    <T>Líquido individual · {reais(item.liquido)}</T>
                    {a.aprovado?.criado_em && (
                      <Botao
                        titulo="Compartilhar demonstrativo"
                        desabilitado={a.ocupado || !!a.cadastro}
                        onPress={() => a.emitir(pessoa)}
                      />
                    )}
                  </>
                )}
              </Cartao>
            )
          })}
          {!!a.erro && <T>{a.erro}</T>}
          {resumo && (
            <Cartao>
              <T>Bruto · {reais(resumo.bruto)}</T>
              <T>Deduções · {reais(resumo.descontos)}</T>
              <T>Líquido do lote · {reais(resumo.liquido)}</T>
            </Cartao>
          )}
          {a.aprovado && (
            <Cartao>
              <T>Simulação bancária · Nenhum envio ou pagamento real.</T>
              {!dados.lote.simulacao ? (
                <Botao
                  titulo="Simular remessa"
                  desabilitado={a.ocupado}
                  onPress={() => a.simular()}
                />
              ) : (
                dados.lote.simulacao.map(({ referencia, funcionario_id, liquido, estado }) => (
                  <Cartao key={referencia}>
                    <T>
                      {
                        dados.lote.previa.funcionarios.find(
                          (p) => p.funcionario_id === funcionario_id
                        )?.nome
                      }{' '}
                      · {reais(liquido)} · Ref. {referencia.slice(0, 8)}
                    </T>
                    <T>Retorno simulado · {estado}</T>
                    {estado === 'pendente' && (
                      <>
                        <Botao
                          titulo="Simular aceite"
                          desabilitado={a.ocupado}
                          onPress={() =>
                            a.simular({ referencia, funcionario_id, liquido, estado: 'aceito' })
                          }
                        />
                        <Botao
                          titulo="Simular rejeição"
                          desabilitado={a.ocupado}
                          onPress={() =>
                            a.simular({ referencia, funcionario_id, liquido, estado: 'rejeitado' })
                          }
                        />
                      </>
                    )}
                  </Cartao>
                ))
              )}
            </Cartao>
          )}
          {a.aprovado?.criado_em && (
            <Botao
              titulo="Compartilhar relatório"
              desabilitado={a.ocupado || !!a.cadastro}
              onPress={() => a.emitir()}
            />
          )}
          {dados.lote.reversoes.map((r) => (
            <T key={r.id}>
              Aprovação revertida em {new Date(r.criado_em).toLocaleString('pt-BR')} · {r.motivo}
            </T>
          ))}
          {a.aprovado?.criado_em &&
            (a.reabrindo ? (
              <>
                <T>
                  Reabrir exige conferir todas as contas e deduções novamente. Esta ação não estorna
                  transferências.
                </T>
                <Campo rotulo="Motivo da reversão">
                  <Entrada
                    accessibilityLabel="Motivo da reversão"
                    value={a.motivo}
                    onChangeText={a.justificar}
                    editable={!a.ocupado}
                    maxLength={240}
                  />
                </Campo>
                <Botao
                  titulo="Confirmar reversão"
                  desabilitado={a.ocupado || !!a.cadastro}
                  onPress={a.reverter}
                />
                <Botao
                  titulo="Cancelar"
                  desabilitado={a.ocupado || !!a.cadastro}
                  onPress={() => a.reabrir(false)}
                />
              </>
            ) : (
              <Botao
                titulo="Reabrir conferência"
                desabilitado={a.ocupado || !!a.cadastro}
                onPress={() => a.reabrir(true)}
              />
            ))}
          {!a.aprovado &&
            (resumo ? (
              <Botao
                titulo="Confirmar aprovação da folha"
                desabilitado={a.ocupado || !!a.cadastro}
                onPress={() => a.enviar(true)}
              />
            ) : (
              <Botao
                titulo="Conferir líquido"
                desabilitado={a.ocupado || !!a.cadastro}
                onPress={() => a.enviar(false)}
              />
            ))}
        </>
      )}
    </Cartao>
  )
}

import { CompararCaixa } from './CompararCaixa'
import {
  categorias,
  moeda,
  resultadoObras,
  hojeRecife,
  situacao,
  reaisPessoais,
  type ResumoObra,
} from '@brain-master/api-client'
import { useLancamentos } from '@/data/financeiro-api'
import { T, Campo, Entrada, Seletor, Botao, Cartao } from '@/components/ui'
export function Lancamentos({ obras, escopo }: { obras: ResumoObra[]; escopo: string }) {
  const a = useLancamentos(escopo)
  const r = a.q.data && !a.q.error ? resultadoObras(obras, a.q.data.itens, a.q.data.folha) : null
  const opcoes = [
    { valor: '', rotulo: 'Empresa inteira' },
    ...obras.map((o) => ({ valor: o.id, rotulo: o.nome })),
  ]
  return (
    <Cartao>
      <T>Contas a pagar e receber</T>
      <T>
        A folha realizada entra automaticamente pela data do pagamento. Não a lance de novo. A baixa
        manual não movimenta dinheiro.
      </T>
      {r && (
        <>
          {a.q.data && <CompararCaixa dados={a.q.data} />}
          <T>Acumulado de todos os períodos</T>
          <T>A pagar · {moeda(r.pagar)}</T>
          <T>A receber · {moeda(r.receber)}</T>
          <T>Faturado · {moeda(r.faturado)}</T>
          <T>Recebidos · {moeda(r.recebido)}</T>
          <T>Pagos · {moeda(r.pago)}</T>
          <T>Folha realizada · {moeda(r.folhaPaga)}</T>
          <T>Saídas consolidadas · {moeda(r.saidas)}</T>
          <T>Saldo consolidado · {moeda(r.saldo)}</T>
          {!!a.q.data?.duplicados && <T>Duplicados ignorados · {a.q.data.duplicados}</T>}
          {!!a.q.data?.sem_data && <T>Pagamentos sem data fora do caixa · {a.q.data.sem_data}</T>}
          {r.meses.map(([mes, x]) => (
            <Cartao key={mes}>
              {x.impostos > BigInt(0) && <T>Impostos por competência · {moeda(x.impostos)}</T>}
              <T>Lançamentos de {mes.split('-').reverse().join('/')}</T>
              <T>
                Emissão · {moeda(x.emitido)} · Despesas e custos por competência ·{' '}
                {moeda(x.despesas)}
              </T>
              <T>
                Entradas · {moeda(x.entradas)} · Saídas · {moeda(x.saidas)}
              </T>
              <T>
                Folha · {moeda(x.folha)} · Saldo do mês · {moeda(x.entradas - x.saidas)}
              </T>
            </Cartao>
          ))}
          <T>Resultado acumulado por obra · Despesas gerais rateadas pela receita medida.</T>
          <T>Empresa antes dos impostos · {moeda(r.resultadoEmpresa)}</T>
          {r.impostos === null ? (
            <T>Impostos — não lançados</T>
          ) : (
            <>
              <T>Impostos informados · {moeda(r.impostos)}</T>
              <T>Da empresa, sem rateio · {moeda(r.impostoEmpresa)}</T>
              <T>Resultado após impostos informados · {moeda(r.resultadoEmpresa - r.impostos)}</T>
            </>
          )}
          {Number(r.semRateio) > 0 && <T>Sem receita para ratear · {moeda(r.semRateio)}</T>}
          {r.obras.map((x, i) => (
            <Cartao key={x.id}>
              <T>{obras[i]?.nome}</T>
              <T>
                Materiais · {moeda(x.material)} · Outros custos diretos · {moeda(x.outro)}
              </T>
              <T>Custos diretos com mão de obra · {moeda(x.custo)}</T>
              <T>
                Administrativas · {moeda(x.administrativa)} · Operacionais · {moeda(x.operacional)}
              </T>
              <T>
                Lucro bruto · {moeda(x.bruto)} · Margem bruta · {x.margem}
              </T>
              {x.imposto > BigInt(0) && <T>Imposto da obra · {moeda(x.imposto)}</T>}
              <T>Resultado antes dos impostos · {moeda(x.resultado)}</T>
            </Cartao>
          ))}
        </>
      )}
      {a.erro && <T>{a.erro}</T>}
      {a.q.error && (
        <Botao
          titulo="Recarregar lançamentos"
          desabilitado={a.ocupado}
          onPress={() => a.q.refetch()}
        />
      )}
      {!a.aberto && !a.alvo && (
        <Botao
          titulo="Novo lançamento"
          desabilitado={a.ocupado}
          onPress={() => {
            a.falha('')
            a.abrir(true)
          }}
        />
      )}
      {a.aberto && (
        <>
          <Campo rotulo="Categoria">
            <Seletor
              titulo="Categoria"
              opcoes={a.tipos}
              valor={a.form.categoria}
              desabilitado={a.ocupado}
              aoMudar={(v) => a.set({ ...a.form, categoria: v as typeof a.form.categoria })}
            />
          </Campo>
          <Campo rotulo="Obra do lançamento">
            <Seletor
              titulo="Obra do lançamento"
              opcoes={opcoes}
              valor={a.form.obra_id}
              desabilitado={a.ocupado}
              aoMudar={(v) => a.set({ ...a.form, obra_id: v })}
            />
          </Campo>
          <Campo rotulo="Descrição">
            <Entrada
              accessibilityLabel="Descrição"
              editable={!a.ocupado}
              value={a.form.descricao}
              onChangeText={(v) => a.set({ ...a.form, descricao: v })}
            />
          </Campo>
          <Campo rotulo="Valor (R$)">
            <Entrada
              accessibilityLabel="Valor (R$)"
              editable={!a.ocupado}
              value={a.form.valor}
              onChangeText={(v) => a.set({ ...a.form, valor: v })}
            />
          </Campo>
          <Campo rotulo="Competência ou emissão (AAAA-MM-DD)">
            <Entrada
              accessibilityLabel="Competência ou emissão (AAAA-MM-DD)"
              editable={!a.ocupado}
              value={a.form.competencia}
              onChangeText={(v) => a.set({ ...a.form, competencia: v })}
            />
          </Campo>
          <Campo rotulo="Vencimento (AAAA-MM-DD)">
            <Entrada
              accessibilityLabel="Vencimento (AAAA-MM-DD)"
              editable={!a.ocupado}
              value={a.form.vencimento}
              onChangeText={(v) => a.set({ ...a.form, vencimento: v })}
            />
          </Campo>
          <Botao titulo="Salvar lançamento" desabilitado={a.ocupado} onPress={() => a.salvar()} />
          <Botao
            titulo="Cancelar lançamento"
            desabilitado={a.ocupado}
            onPress={() => {
              a.abrir(false)
              a.falha('')
            }}
          />
        </>
      )}
      {a.q.data?.itens.length === 0 && <T>Nenhum lançamento.</T>}
      {a.q.data?.itens.map((x) => (
        <Cartao key={x.id}>
          <T>
            {x.descricao} · {reaisPessoais((x.centavos / 100).toFixed(2))}
          </T>
          <T>
            {categorias[x.categoria]} ·{' '}
            {x.obra_id
              ? (obras.find((o) => o.id === x.obra_id)?.nome ?? 'Obra indisponível')
              : 'Empresa inteira'}
          </T>
          <T>
            Competência · {x.competencia} · Vencimento · {x.vencimento}
          </T>
          <T>
            {situacao(x, hojeRecife())} {x.baixa}
          </T>
          {!x.baixa && !a.aberto && !a.alvo && (
            <Botao
              titulo="Registrar baixa"
              desabilitado={a.ocupado}
              onPress={() => {
                a.falha('')
                a.datar(hojeRecife())
                a.selecionar(x.id)
              }}
            />
          )}
          {a.alvo === x.id && (
            <>
              <Campo rotulo="Data da baixa (AAAA-MM-DD)">
                <Entrada
                  accessibilityLabel="Data da baixa (AAAA-MM-DD)"
                  editable={!a.ocupado}
                  value={a.data}
                  onChangeText={(v) => a.datar(v)}
                />
              </Campo>
              <Botao
                titulo="Confirmar baixa"
                desabilitado={a.ocupado}
                onPress={() => a.salvar(x.id)}
              />
              <Botao
                titulo="Cancelar baixa"
                desabilitado={a.ocupado}
                onPress={() => {
                  a.selecionar('')
                  a.falha('')
                }}
              />
            </>
          )}
        </Cartao>
      ))}
    </Cartao>
  )
}

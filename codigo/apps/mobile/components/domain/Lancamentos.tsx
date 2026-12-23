import {
  categorias,
  hojeRecife,
  situacao,
  reaisPessoais,
  type ResumoObra,
} from '@brain-master/api-client'
import { useLancamentos } from '@/data/financeiro-api'
import { T, Campo, Entrada, Seletor, Botao, Cartao } from '@/components/ui'
export function Lancamentos({ obras, escopo }: { obras: ResumoObra[]; escopo: string }) {
  const a = useLancamentos(escopo)
  const opcoes = [
    { valor: '', rotulo: 'Empresa inteira' },
    ...obras.map((o) => ({ valor: o.id, rotulo: o.nome })),
  ]
  return (
    <Cartao>
      <T>Contas a pagar e receber</T>
      <T>
        Lançamentos manuais separados da folha. A baixa registra o valor integral e não movimenta
        dinheiro.
      </T>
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
      {a.q.data?.length === 0 && <T>Nenhum lançamento.</T>}
      {a.q.data?.map((x) => (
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

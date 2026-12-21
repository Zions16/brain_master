import { useState } from 'react'
import { useAvanco } from '@/data/avanco-api'
import {
  Botao,
  Campo,
  Seletor,
  Entrada,
  Cartao,
  Tela,
  Cabecalho,
  T,
  Progresso,
  Aviso,
  Carregando,
  ErroEstado,
} from '@/components/ui'
export function AvancoApi() {
  const a = useAvanco()
  const { gestor, acesso, obras, salvar } = a
  const [id, editar] = useState('')
  const [valor, definir] = useState('')
  function abrir(obra: string, n: number | null) {
    salvar.reset()
    editar(obra)
    definir(n == null ? '' : String(n).replace('.', ','))
  }
  function enviar() {
    if (!gestor || !id || salvar.isPending) return
    salvar.mutate({ id, valor }, { onSuccess: () => editar('') })
  }
  if (!acesso)
    return (
      <Tela>
        <Aviso>Sem acesso às obras.</Aviso>
      </Tela>
    )
  return (
    <Tela abas>
      <Cabecalho titulo="Obras" />
      {gestor && !a.form && (
        <Botao
          titulo={'Cadastrar obra'}
          desabilitado={a.gravar.isPending}
          onPress={() => a.iniciar()}
        />
      )}
      {a.gravar.isSuccess && !a.form && <T>Obra salva.</T>}
      {gestor && a.form && (
        <Cartao>
          <T>{a.alvo ? 'Editar obra' : 'Nova obra'}</T>
          {a.campos.map((k) => (
            <Campo key={k} rotulo={a.camposObra[k]}>
              <Entrada
                editable={!a.gravar.isPending}
                value={a.form?.[k] ?? ''}
                onChangeText={(v) => a.definir({ ...a.form, [k]: v })}
              />
            </Campo>
          ))}
          <Campo rotulo="Periodicidade da folha">
            <Seletor
              titulo="Periodicidade da folha"
              valor={a.form.periodicidade}
              opcoes={a.frequencias}
              desabilitado={a.gravar.isPending}
              aoMudar={(v) => a.definir({ ...a.form, periodicidade: v })}
            />
          </Campo>
          {a.gravar.error && <T>{a.gravar.error.message}</T>}
          <Botao
            titulo={'Salvar obra'}
            desabilitado={a.gravar.isPending}
            onPress={() => a.form && a.gravar.mutate(a.form)}
          />
          <Botao
            titulo={'Cancelar cadastro'}
            desabilitado={a.gravar.isPending}
            onPress={() => a.definir(undefined)}
          />
        </Cartao>
      )}
      {obras.isLoading && <Carregando />}
      {obras.error && <ErroEstado erro={obras.error} aoTentar={() => obras.refetch()} />}
      {obras.data?.length === 0 && <Aviso>Nenhuma obra disponível.</Aviso>}
      {obras.data?.map((o) => {
        const n = o.avanco_fisico
        const texto = n == null ? 'Não informado' : String(n).replace('.', ',') + '%'
        const salvo = salvar.isSuccess && salvar.data.id === o.id
        return (
          <Cartao key={o.id}>
            <T>
              {o.nome} · {o.status}
            </T>
            <T>Avanço físico · {texto}</T>
            {n != null && <Progresso valor={n} rotulo={'Avanço físico de ' + o.nome} />}
            <Botao
              titulo={a.detalhe === o.id ? 'Ocultar detalhes' : 'Ver detalhes'}
              desabilitado={a.gravar.isPending}
              onPress={() => a.mostrar(a.detalhe === o.id ? '' : o.id)}
            />
            {a.detalhe === o.id && (
              <>
                <T>Código · {o.codigo ?? '—'}</T>
                {a.campos
                  .filter((k) => k !== 'nome')
                  .map((k) => (
                    <T key={k}>
                      {a.camposObra[k]} · {o[k] || '—'}
                    </T>
                  ))}
                <T>Folha · {o.periodicidade || 'Sem definição'}</T>
              </>
            )}
            {gestor && !a.form && (
              <Botao
                titulo={'Editar obra'}
                desabilitado={a.gravar.isPending}
                onPress={() => a.iniciar(o)}
              />
            )}
            {salvo && <Aviso>Avanço atualizado.</Aviso>}
            {gestor &&
              (id === o.id ? (
                <>
                  <Campo rotulo="Novo avanço (%)">
                    <Entrada
                      keyboardType="decimal-pad"
                      accessibilityLabel="Novo avanço (%)"
                      editable={!salvar.isPending}
                      value={valor}
                      onChangeText={definir}
                    />
                  </Campo>
                  {salvar.error && <Aviso>{salvar.error.message}</Aviso>}
                  <Botao titulo="Salvar avanço" desabilitado={salvar.isPending} onPress={enviar} />
                  <Botao
                    titulo="Cancelar"
                    variante="secundario"
                    desabilitado={salvar.isPending}
                    onPress={() => abrir('', null)}
                  />
                </>
              ) : (
                <Botao
                  titulo="Atualizar avanço"
                  desabilitado={salvar.isPending}
                  onPress={() => abrir(o.id, n)}
                />
              ))}
          </Cartao>
        )
      })}
    </Tela>
  )
}

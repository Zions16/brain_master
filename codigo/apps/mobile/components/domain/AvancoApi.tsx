import { useState } from 'react'
import { useAvanco } from '@/data/avanco-api'
import {
  Botao,
  Campo,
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
  const { gestor, acesso, obras, salvar } = useAvanco()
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

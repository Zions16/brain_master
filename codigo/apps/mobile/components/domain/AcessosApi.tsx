import { Alert } from 'react-native'
import { PERFIL_LABEL } from '@brain-master/demo'
import { useAcessos } from '@/data/acessos'
import {
  Tela,
  T,
  Botao,
  Campo,
  Entrada,
  Seletor,
  Cartao,
  Cabecalho,
  Carregando,
  ErroEstado,
  Aviso,
} from '@/components/ui'

function confirmar(titulo: string, mensagem: string, acao: () => Promise<void>) {
  Alert.alert(titulo, mensagem, [
    { text: 'Voltar', style: 'cancel' },
    { text: 'Confirmar', onPress: () => void acao() },
  ])
}

export function AcessosApi() {
  const a = useAcessos()
  const { data, error, refetch } = a.consulta
  if (!a.gestor)
    return (
      <Tela>
        <Aviso>Acesso restrito ao gestor.</Aviso>
      </Tela>
    )
  if (a.codigo)
    return (
      <Tela>
        <Cartao>
          <T>Código de {a.codigo.nome}</T>
          <T>{a.codigo.codigo_acesso}</T>
          <T v="legenda">Entregue o código diretamente ao engenheiro. Ele só aparece agora.</T>
          <Botao titulo="Ocultar e voltar" onPress={a.ocultar} />
        </Cartao>
      </Tela>
    )
  if (error)
    return (
      <Tela>
        <ErroEstado erro={error} aoTentar={refetch} />
      </Tela>
    )
  if (!data)
    return (
      <Tela>
        <Carregando />
      </Tela>
    )
  return (
    <Tela>
      <Cabecalho voltar titulo="Usuários e acessos" />
      {!!a.erro && <Aviso>{a.erro}</Aviso>}
      {!!a.aviso && <Aviso>{a.aviso}</Aviso>}
      <Cartao>
        <T>Novo engenheiro</T>
        <Campo rotulo="Nome completo">
          <Entrada value={a.nome} onChangeText={a.setNome} maxLength={100} accessibilityLabel="Nome completo" />
        </Campo>
        <Botao titulo="Criar e gerar código" desabilitado={a.ocupado || a.nome.trim().length < 2} onPress={a.criar} />
      </Cartao>
      <Cartao>
        <T>Convite por e-mail</T>
        <Campo rotulo="E-mail">
          <Entrada
            accessibilityLabel="E-mail"
            autoCapitalize="none"
            keyboardType="email-address"
            value={a.email}
            onChangeText={a.setEmail}
            maxLength={254}
          />
        </Campo>
        <Campo rotulo="Perfil">
          <Seletor
            titulo="Perfil"
            valor={a.perfil}
            aoMudar={a.setPerfil}
            opcoes={[
              { valor: 'FINANCEIRO', rotulo: 'Financeiro' },
              { valor: 'COMPRAS', rotulo: 'Compras' },
              { valor: 'GESTOR', rotulo: 'Gestor' },
            ]}
          />
        </Campo>
        <Botao
          titulo="Enviar convite"
          desabilitado={a.ocupado || !a.email.trim()}
          onPress={() =>
            confirmar(
              'Convidar como ' + PERFIL_LABEL[a.perfil] + '?',
              a.email + ' · Um convite anterior pendente será substituído.',
              a.convidar
            )
          }
        />
      </Cartao>
      <T>Equipe · {data.usuarios.length}</T>
      {data.usuarios.map((u) => (
        <Cartao key={u.id}>
          <T>{u.nome}</T>
          <T v="legenda">
            {PERFIL_LABEL[u.perfil]} · {u.ativo ? 'Ativo' : 'Inativo'}
          </T>
          {u.perfil === 'ENGENHEIRO' && u.ativo && (
            <>
              <Botao
                titulo="Gerar novo código"
                variante="secundario"
                desabilitado={a.ocupado}
                onPress={() =>
                  confirmar(u.nome, 'O código anterior e as sessões serão invalidados.', () => a.renovar(u.id))
                }
              />
              {!!u.codigo_acesso_gerado_em && (
                <Botao
                  titulo="Revogar código"
                  variante="secundario"
                  desabilitado={a.ocupado}
                  onPress={() => confirmar(u.nome, 'Revogar o código e encerrar as sessões?', () => a.revogar(u.id))}
                />
              )}
            </>
          )}
        </Cartao>
      ))}
      <T>Convites</T>
      {!data.convites.length && <T>Nenhum convite registrado.</T>}
      {data.convites.map((c) => (
        <Cartao key={c.id}>
          <T>{c.email}</T>
          <T v="legenda">
            {PERFIL_LABEL[c.perfil]} · {c.situacao}
          </T>
          {c.situacao === 'pendente' && (
            <Botao
              titulo="Cancelar convite"
              desabilitado={a.ocupado}
              onPress={() => confirmar('Cancelar convite?', c.email, () => a.cancelar(c.id))}
            />
          )}
        </Cartao>
      ))}
    </Tela>
  )
}

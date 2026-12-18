import * as React from 'react'
import { Share, View } from 'react-native'
import { Stack } from 'expo-router'
import { PERFIL_LABEL, relativo, type UsuarioSistema } from '@brain-master/demo'
import { useRepoMutation, useUsuarios } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { Avatar, Aviso, Botao, BotaoIcone, Campo, Carregando, Cartao, Entrada, ErroEstado, Folha, Segmentado, Selo, T, Tela } from '@/components/ui'
import { Restrito } from '@/components/domain/acesso'

import { MODO_DEMONSTRACAO } from '@/data'
import { useSessao } from '@/lib/sessao'
import { AcessosApi } from '@/components/domain/AcessosApi'

export default function Usuarios() {
  const u = useSessao(s=>s.usuario)
  return (
    <Restrito area="usuarios">
      {MODO_DEMONSTRACAO ? <Lista /> : <AcessosApi key={u?.empresa_id + ':' + u?.id}/>}
    </Restrito>
  )
}

function Lista() {
  const { data, isLoading, error, refetch } = useUsuarios()
  const [novo, setNovo] = React.useState(false)
  const regenerar = useRepoMutation('regenerarToken', { sucesso: (u) => `Novo código de ${u.nome.split(' ')[0]}: ${u.token_acesso}` })
  return (
    <>
      <Stack.Screen options={{ title: 'Usuários e acessos', headerRight: () => <BotaoIcone icone="user-plus" rotulo="Novo usuário" onPress={() => setNovo(true)} /> }} />
      <Tela>
        <Aviso tom="neutro" icone="key">
          Engenheiros entram com código de campo. Financeiro e compras entram com e-mail e senha. Funcionários recebem o código no próprio cadastro.
        </Aviso>
        {isLoading ? (
          <Carregando />
        ) : error ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : (
          <View style={{ gap: esp.sm }}>
            {(data ?? []).map((u) => (
              <Cartao key={u.id} style={{ gap: esp.md, padding: esp.md + 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.md }}>
                  <Avatar nome={u.nome} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T v="corpoForte" style={{ fontSize: 14 }} numberOfLines={1}>
                      {u.nome}
                    </T>
                    <T v="legenda" numberOfLines={1}>
                      {u.email}
                    </T>
                    <T v="legenda">{u.ultimo_acesso ? `Último acesso ${relativo(u.ultimo_acesso)}` : 'Ainda não acessou'}</T>
                  </View>
                  <Selo tom={u.perfil === 'GESTOR' ? 'escuro' : 'neutro'}>{PERFIL_LABEL[u.perfil]}</Selo>
                </View>
                {u.token_acesso && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.sm, padding: esp.sm + 2, borderRadius: 10, backgroundColor: cor.superficieAlt }}>
                    <T v="numero" style={{ flex: 1, letterSpacing: 1.5 }} selectable>
                      {u.token_acesso}
                    </T>
                    <BotaoIcone icone="share-2" rotulo="Compartilhar código" onPress={() => Share.share({ message: `Seu código de acesso ao Brain Master: ${u.token_acesso}` })} />
                    <BotaoIcone icone="refresh-cw" rotulo="Gerar novo código" onPress={() => regenerar.mutate([u.id])} />
                  </View>
                )}
              </Cartao>
            ))}
          </View>
        )}
      </Tela>
      <NovoUsuario aberta={novo} aoFechar={() => setNovo(false)} />
    </>
  )
}

function NovoUsuario({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const [nome, setNome] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [perfil, setPerfil] = React.useState<UsuarioSistema['perfil']>('ENGENHEIRO')
  const [tentou, setTentou] = React.useState(false)
  const criar = useRepoMutation('criarUsuario', { sucesso: (u) => (u.token_acesso ? `${u.nome} convidado(a). Código: ${u.token_acesso}` : `${u.nome} convidado(a)`), onSuccess: aoFechar })
  React.useEffect(() => {
    if (aberta) {
      setNome('')
      setEmail('')
      setPerfil('ENGENHEIRO')
      setTentou(false)
    }
  }, [aberta])
  const erros = { nome: nome.trim().length < 3 ? 'Informe o nome completo.' : undefined, email: !/^\S+@\S+\.\S+$/.test(email) ? 'Informe um e-mail válido.' : undefined }
  return (
    <Folha
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Convidar usuário"
      descricao="Simulação: nenhum convite é enviado."
      rodape={
        <>
          <Botao titulo="Cancelar" variante="secundario" onPress={aoFechar} style={{ flex: 1 }} />
          <Botao
            titulo="Convidar"
            variante="escuro"
            carregando={criar.isPending}
            style={{ flex: 1.4 }}
            onPress={() => {
              setTentou(true)
              if (Object.values(erros).some(Boolean)) return
              criar.mutate([{ nome, email, perfil }])
            }}
          />
        </>
      }
    >
      <Campo rotulo="Perfil">
        <Segmentado
          valor={perfil}
          aoMudar={setPerfil}
          opcoes={[
            { valor: 'ENGENHEIRO', rotulo: 'Engenheiro' },
            { valor: 'FINANCEIRO', rotulo: 'Financeiro' },
            { valor: 'COMPRAS', rotulo: 'Compras' },
          ]}
        />
      </Campo>
      <Campo rotulo="Nome" obrigatorio erro={tentou ? erros.nome : undefined}>
        <Entrada value={nome} onChangeText={setNome} placeholder="Nome completo" erro={tentou && !!erros.nome} accessibilityLabel="Nome" />
      </Campo>
      <Campo rotulo="E-mail" obrigatorio erro={tentou ? erros.email : undefined}>
        <Entrada value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="nome@construtora.com.br" erro={tentou && !!erros.email} accessibilityLabel="E-mail" />
      </Campo>
    </Folha>
  )
}

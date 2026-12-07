import * as React from 'react'
import { View } from 'react-native'
import { Stack } from 'expo-router'
import { PERFIL_DESCRICAO, PERFIL_LABEL } from '@brain-master/demo'
import { useEmpresa } from '@/data/hooks'
import { esp } from '@/constants/theme'
import { useSessao } from '@/lib/sessao'
import { toast } from '@/lib/toast'
import { Avatar, Aviso, Botao, Campo, Cartao, Entrada, Pares, Secao, Selo, T, Tela } from '@/components/ui'
import { TrocarPerfilFolha } from '@/components/domain/perfil'

export default function Perfil() {
  const u = useSessao((s) => s.usuario)
  const { data: empresa } = useEmpresa()
  const [nome, setNome] = React.useState(u?.nome ?? '')
  const [telefone, setTelefone] = React.useState('')
  const [trocar, setTrocar] = React.useState(false)
  if (!u) return null
  return (
    <>
      <Stack.Screen options={{ title: 'Meu perfil' }} />
      <Tela>
        <View style={{ alignItems: 'center', gap: esp.sm }}>
          <Avatar nome={u.nome} tamanho={76} />
          <T v="titulo">{u.nome}</T>
          <Selo tom="marca">{PERFIL_LABEL[u.perfil]}</Selo>
          <T v="pequeno" style={{ textAlign: 'center' }}>
            {PERFIL_DESCRICAO[u.perfil]}
          </T>
        </View>
        <Secao titulo="Seus dados">
          <Campo rotulo="Nome">
            <Entrada value={nome} onChangeText={setNome} accessibilityLabel="Nome" />
          </Campo>
          <Campo rotulo="Telefone">
            <Entrada value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" placeholder="(81) 90000-0000" accessibilityLabel="Telefone" />
          </Campo>
          <Botao titulo="Salvar" variante="escuro" onPress={() => toast.sucesso('Dados salvos (simulação)', 'Nesta versão nada é enviado ao servidor.')} />
        </Secao>
        <Secao titulo="Empresa">
          <Cartao style={{ paddingVertical: esp.xs }}>
            <Pares
              itens={[
                { rotulo: 'Empresa', valor: empresa?.nome ?? '' },
                { rotulo: 'CNPJ', valor: empresa?.cnpj ?? '' },
                { rotulo: 'Cidade', valor: empresa?.cidade ?? '' },
              ]}
            />
          </Cartao>
        </Secao>
        <Aviso tom="neutro" icone="shield" titulo="Segurança no produto">
          No produto, o acesso é por e-mail e senha (ou código de campo) e o token fica guardado no cofre seguro do aparelho.
        </Aviso>
        <Botao titulo="Trocar de perfil (demo)" icone="repeat" variante="secundario" onPress={() => setTrocar(true)} />
        <TrocarPerfilFolha aberta={trocar} aoFechar={() => setTrocar(false)} />
      </Tela>
    </>
  )
}

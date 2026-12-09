import * as React from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQueryClient } from '@tanstack/react-query'
import { cor, esp } from '@/constants/theme'
import { useSessao } from '@/lib/sessao'
import { toast } from '@/lib/toast'
import { MODO_DEMONSTRACAO, autenticacao } from '@/data'
import { Aviso, Botao, BotaoIcone, Campo, Entrada, Marcador, T } from '@/components/ui'

export default function Cadastro() {
  const insets = useSafeAreaInsets()
  const qc = useQueryClient()
  const entrarComoPerfil = useSessao((s) => s.entrarComoPerfil)
  const [f, setF] = React.useState({ empresa: '', nome: '', email: '', senha: '' })
  const [aceite, setAceite] = React.useState(false)
  const [tentou, setTentou] = React.useState(false)
  const [enviando, setEnviando] = React.useState(false)
  const [erroApi, setErroApi] = React.useState('')

  const erros = {
    empresa: f.empresa.trim().length < 3 ? 'Informe o nome da empresa.' : undefined,
    nome: f.nome.trim().split(/\s+/).length < 2 ? 'Informe nome e sobrenome.' : undefined,
    email: !/^\S+@\S+\.\S+$/.test(f.email) ? 'Informe um e-mail válido.' : undefined,
    senha: MODO_DEMONSTRACAO
      ? f.senha.length < 8 ? 'Use pelo menos 8 caracteres.' : undefined
      : f.senha.length < 10 || !/[A-Za-z]/.test(f.senha) || !/[0-9]/.test(f.senha)
        ? 'Use pelo menos 10 caracteres, com letras e números.'
        : undefined,
    aceite: !aceite ? 'É preciso aceitar os termos.' : undefined,
  }

  function criar() {
    setTentou(true)
    if (Object.values(erros).some(Boolean)) return
    setEnviando(true)
    setErroApi('')
    if (!MODO_DEMONSTRACAO && autenticacao) {
      qc.clear()
      autenticacao
        .cadastrar({ nome_empresa: f.empresa.trim(), nome_gestor: f.nome.trim(), email: f.email.trim(), senha: f.senha })
        .then(() => router.replace('/inicio'))
        .catch((e: unknown) => {
          setErroApi(e instanceof Error && e.message ? e.message : 'Não foi possível criar a conta.')
          setEnviando(false)
        })
      return
    }
    setTimeout(() => {
      qc.clear()
      entrarComoPerfil('GESTOR')
      toast.sucesso('Conta de demonstração criada', 'Nada foi enviado. Você entrou como gestor da empresa fictícia.')
      router.replace('/inicio')
    }, 600)
  }

  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }))

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: cor.superficie }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + esp.sm, paddingHorizontal: esp.xl, paddingBottom: insets.bottom + esp.xxl, gap: esp.lg }}>
        <View style={{ marginLeft: -esp.md }}>
          <BotaoIcone icone="arrow-left" rotulo="Voltar" onPress={() => router.back()} />
        </View>
        <View>
          <T v="display">Criar conta</T>
          <T v="pequeno" style={{ marginTop: 4 }}>
            14 dias grátis, sem cartão de crédito.
          </T>
        </View>
        {MODO_DEMONSTRACAO && (
          <Aviso tom="info" icone="info">
            Versão de demonstração: o cadastro é simulado e nenhum dado é enviado.
          </Aviso>
        )}
        <Campo rotulo="Empresa" obrigatorio erro={tentou ? erros.empresa : undefined}>
          <Entrada value={f.empresa} onChangeText={set('empresa')} placeholder="Construtora Exemplo" erro={tentou && !!erros.empresa} accessibilityLabel="Empresa" />
        </Campo>
        <Campo rotulo="Seu nome" obrigatorio erro={tentou ? erros.nome : undefined}>
          <Entrada value={f.nome} onChangeText={set('nome')} autoComplete="name" placeholder="Nome e sobrenome" erro={tentou && !!erros.nome} accessibilityLabel="Seu nome" />
        </Campo>
        <Campo rotulo="E-mail" obrigatorio erro={tentou ? erros.email : undefined}>
          <Entrada value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="voce@construtora.com.br" erro={tentou && !!erros.email} accessibilityLabel="E-mail" />
        </Campo>
        <Campo rotulo="Senha" obrigatorio erro={tentou ? erros.senha : undefined} dica={MODO_DEMONSTRACAO ? 'Mínimo de 8 caracteres.' : 'Mínimo de 10 caracteres, com letras e números.'}>
          <Entrada value={f.senha} onChangeText={set('senha')} secureTextEntry autoComplete="new-password" erro={tentou && !!erros.senha} accessibilityLabel="Senha" />
        </Campo>
        <Marcador marcado={aceite} aoMudar={setAceite} rotulo="Aceito os termos de uso e a política de privacidade" />
        {tentou && erros.aceite && (
          <T v="pequeno" cor={cor.perigo}>
            {erros.aceite}
          </T>
        )}
        {!!erroApi && (
          <T v="pequeno" cor={cor.perigo} accessibilityLiveRegion="polite">
            {erroApi}
          </T>
        )}
        <Botao titulo="Criar conta e começar" tamanho="lg" carregando={enviando} onPress={criar} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

// Recuperar senha (modo api). O link chega por e-mail e é aberto no navegador
// (tela /redefinir-senha do web); depois a pessoa volta e entra no app.
import * as React from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { cor, esp } from '@/constants/theme'
import { Aviso, Botao, BotaoIcone, Campo, Entrada, T } from '@/components/ui'
import { MODO_DEMONSTRACAO, autenticacao } from '@/data'

export default function RecuperarSenha() {
  const insets = useSafeAreaInsets()
  const [email, setEmail] = React.useState('')
  const [erro, setErro] = React.useState('')
  const [enviado, setEnviado] = React.useState(false)
  const [enviando, setEnviando] = React.useState(false)

  async function enviar() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErro('Informe um e-mail válido.')
    if (!autenticacao) return
    setErro('')
    setEnviando(true)
    try {
      await autenticacao.recuperarSenha(email.trim())
      setEnviado(true)
    } catch (e) {
      setErro(e instanceof Error && e.message ? e.message : 'Não foi possível enviar. Tente de novo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: cor.superficie }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + esp.sm, paddingHorizontal: esp.xl, paddingBottom: insets.bottom + esp.xxl, gap: esp.lg }}>
        <View style={{ marginLeft: -esp.md }}>
          <BotaoIcone icone="arrow-left" rotulo="Voltar" onPress={() => router.back()} />
        </View>
        <View>
          <T v="display">Recuperar senha</T>
          <T v="pequeno" style={{ marginTop: 4 }}>
            Informe o e-mail da sua conta. Vamos enviar um link para você criar uma nova senha.
          </T>
        </View>
        {MODO_DEMONSTRACAO ? (
          <Aviso tom="info" icone="info">Na demonstração não há senha a recuperar: entre escolhendo um perfil.</Aviso>
        ) : enviado ? (
          <Aviso tom="info" icone="mail">
            Se o e-mail estiver cadastrado, você vai receber as instruções. O link vale por 30 minutos.
          </Aviso>
        ) : (
          <>
            <Campo rotulo="E-mail" obrigatorio erro={erro || undefined}>
              <Entrada value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="voce@construtora.com.br" erro={!!erro} accessibilityLabel="E-mail" />
            </Campo>
            <Botao titulo="Enviar link" variante="escuro" tamanho="lg" carregando={enviando} onPress={enviar} />
          </>
        )}
        <Botao titulo="Voltar para o login" variante="secundario" onPress={() => router.replace('/login')} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

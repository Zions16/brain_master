import * as React from 'react'
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Feather } from '@expo/vector-icons'
import { StatusBar } from 'expo-status-bar'
import { useQueryClient } from '@tanstack/react-query'
import { PERFIL_DESCRICAO, PERFIL_LABEL, PERFIS, USUARIO_DEMO, type Perfil } from '@brain-master/demo'
import { cor, esp, fonte, raio } from '@/constants/theme'
import { useSessao } from '@/lib/sessao'
import { toque } from '@/lib/toast'
import { Botao, Campo, Entrada, Segmentado, T } from '@/components/ui'
import type { Icone } from '@/lib/perfis'

const ICONE: Record<Perfil, Icone> = {
  GESTOR: 'briefcase',
  ENGENHEIRO: 'compass',
  FUNCIONARIO: 'user',
  FINANCEIRO: 'dollar-sign',
  COMPRAS: 'shopping-cart',
}

export default function Login() {
  const insets = useSafeAreaInsets()
  const qc = useQueryClient()
  const entrarComoPerfil = useSessao((s) => s.entrarComoPerfil)
  const [modo, setModo] = React.useState<'email' | 'codigo'>('email')
  const [email, setEmail] = React.useState('')
  const [senha, setSenha] = React.useState('')
  const [codigo, setCodigo] = React.useState('')
  const [erro, setErro] = React.useState('')
  const [entrando, setEntrando] = React.useState<string | null>(null)

  function entrar(perfil: Perfil, chave: string) {
    setEntrando(chave)
    qc.clear()
    setTimeout(() => {
      entrarComoPerfil(perfil)
      router.replace('/inicio')
    }, 350)
  }

  function enviar() {
    if (modo === 'email') {
      if (!email.includes('@') || senha.length < 6) return setErro('Informe um e-mail válido e uma senha com pelo menos 6 caracteres.')
      setErro('')
      return entrar('GESTOR', 'form')
    }
    const c = codigo.trim().toUpperCase()
    if (/^FUN-\d{5}$/.test(c)) return entrar('FUNCIONARIO', 'form')
    if (/^ENG-\d{5}$/.test(c)) return entrar('ENGENHEIRO', 'form')
    setErro('Código inválido. Use o formato FUN-12345 ou ENG-12345.')
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: cor.superficie }}>
      <StatusBar style="light" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + esp.xxl }}>
        <View style={[st.hero, { paddingTop: insets.top + esp.xl }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: esp.sm }}>
            <Image source={require('../../assets/splash-icon.png')} style={st.logo} accessibilityIgnoresInvertColors />
            <T v="corpoForte" cor={cor.textoInverso} style={{ fontFamily: fonte.titulo, fontSize: 17 }}>
              Brain<T cor={cor.marca} style={{ fontFamily: fonte.titulo, fontSize: 17 }}>Master</T>
            </T>
          </View>
          <T v="display" cor={cor.textoInverso} style={{ marginTop: esp.xxl, fontSize: 30, lineHeight: 36 }}>
            Do canteiro ao pagamento, <T v="display" cor={cor.marca} style={{ fontSize: 30, lineHeight: 36 }}>sem planilha.</T>
          </T>
          <T v="pequeno" cor="#a1a1aa" style={{ marginTop: esp.sm }}>
            Medição por produção, aprovação, fechamento e pagamento da equipe.
          </T>
        </View>

        <View style={{ padding: esp.xl, gap: esp.lg }}>
          <View style={st.demo}>
            <T v="subtitulo">Explorar a demonstração</T>
            <T v="pequeno" cor={cor.textoSec}>
              Nenhuma credencial é verificada nesta versão. Escolha um perfil para entrar com dados fictícios.
            </T>
            <View style={{ gap: esp.sm, marginTop: esp.sm }}>
              {PERFIS.map((p) => (
                <Pressable
                  key={p}
                  disabled={!!entrando}
                  accessibilityRole="button"
                  accessibilityLabel={`Entrar como ${PERFIL_LABEL[p]}, ${USUARIO_DEMO[p].nome}`}
                  onPress={() => {
                    toque()
                    entrar(p, p)
                  }}
                  style={({ pressed }) => [st.perfil, pressed && { transform: [{ scale: 0.985 }], borderColor: cor.bordaForte }, entrando && entrando !== p && { opacity: 0.5 }]}
                >
                  <View style={st.perfilIcone}>
                    <Feather name={ICONE[p]} size={17} color={cor.marcaTexto} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T v="corpoForte" numberOfLines={1} style={{ fontSize: 14 }}>
                      {PERFIL_LABEL[p]} <T v="pequeno">· {USUARIO_DEMO[p].nome}</T>
                    </T>
                    <T v="legenda" numberOfLines={2}>
                      {PERFIL_DESCRICAO[p]}
                    </T>
                  </View>
                  <Feather name={entrando === p ? 'loader' : 'arrow-right'} size={18} color={cor.textoTerc} />
                </Pressable>
              ))}
            </View>
          </View>

          <View style={st.separador}>
            <View style={st.linha} />
            <T v="legenda">ou simule o acesso</T>
            <View style={st.linha} />
          </View>

          <Segmentado
            valor={modo}
            aoMudar={(v) => {
              setModo(v)
              setErro('')
            }}
            opcoes={[
              { valor: 'email', rotulo: 'E-mail e senha' },
              { valor: 'codigo', rotulo: 'Código de campo' },
            ]}
          />
          {modo === 'email' ? (
            <>
              <Campo rotulo="E-mail">
                <Entrada value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="voce@construtora.com.br" accessibilityLabel="E-mail" />
              </Campo>
              <Campo rotulo="Senha">
                <Entrada value={senha} onChangeText={setSenha} secureTextEntry autoComplete="password" placeholder="Mínimo de 6 caracteres" accessibilityLabel="Senha" />
              </Campo>
            </>
          ) : (
            <Campo rotulo="Código de acesso" dica="Engenheiros e funcionários recebem o código do gestor. Ex.: FUN-31407 ou ENG-48213.">
              <Entrada value={codigo} onChangeText={(t) => setCodigo(t.toUpperCase())} autoCapitalize="characters" placeholder="FUN-00000" accessibilityLabel="Código de acesso" />
            </Campo>
          )}
          {!!erro && (
            <T v="pequeno" cor={cor.perigo} accessibilityLiveRegion="polite">
              {erro}
            </T>
          )}
          <Botao titulo={modo === 'email' ? 'Entrar' : 'Entrar com código'} variante="escuro" tamanho="lg" carregando={entrando === 'form'} onPress={enviar} />
          <Pressable onPress={() => router.push('/cadastro')} accessibilityRole="link" style={{ alignSelf: 'center', paddingVertical: esp.sm }}>
            <T v="pequeno">
              Ainda não tem conta? <T v="corpoForte" cor={cor.marcaTexto} style={{ fontSize: 13 }}>Teste grátis por 14 dias</T>
            </T>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const st = StyleSheet.create({
  hero: { backgroundColor: cor.escuroProfundo, paddingHorizontal: esp.xl, paddingBottom: esp.xxxl, borderBottomLeftRadius: raio.xl + 8, borderBottomRightRadius: raio.xl + 8 },
  logo: { width: 34, height: 34 },
  demo: { gap: 4, padding: esp.lg, borderRadius: raio.lg, backgroundColor: cor.marcaFundo, borderWidth: 1, borderColor: '#fed7aa', marginTop: -esp.xxxl - esp.sm },
  perfil: { flexDirection: 'row', alignItems: 'center', gap: esp.md, padding: esp.md, borderRadius: raio.md, backgroundColor: cor.superficie, borderWidth: 1, borderColor: cor.borda, minHeight: 60 },
  perfilIcone: { width: 36, height: 36, borderRadius: 10, backgroundColor: cor.marcaSuave, alignItems: 'center', justifyContent: 'center' },
  separador: { flexDirection: 'row', alignItems: 'center', gap: esp.md, marginTop: esp.sm },
  linha: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: cor.borda },
})

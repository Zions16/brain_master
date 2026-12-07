import * as React from 'react'
import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { Feather } from '@expo/vector-icons'
import { useQueryClient } from '@tanstack/react-query'
import { PERFIL_DESCRICAO, PERFIL_LABEL, PERFIS, USUARIO_DEMO } from '@brain-master/demo'
import { cor, esp, raio } from '@/constants/theme'
import { useSessao } from '@/lib/sessao'
import { toast, toque } from '@/lib/toast'
import { Aviso, Folha, T } from '@/components/ui'

/** Seletor de perfil da DEMONSTRAÇÃO. Não é autenticação. */
export function TrocarPerfilFolha({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const atual = useSessao((s) => s.usuario?.perfil)
  const entrar = useSessao((s) => s.entrarComoPerfil)
  const qc = useQueryClient()
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo="Trocar de perfil" descricao="Cada perfil vê menus, telas e dados diferentes.">
      <Aviso tom="neutro" icone="info">
        Recurso só da demonstração. No produto, cada pessoa entra com o próprio acesso.
      </Aviso>
      <View style={{ gap: esp.sm }}>
        {PERFIS.map((p) => {
          const sel = p === atual
          return (
            <Pressable
              key={p}
              accessibilityRole="radio"
              accessibilityState={{ selected: sel }}
              onPress={() => {
                toque()
                aoFechar()
                if (sel) return
                qc.clear()
                entrar(p)
                router.replace('/inicio')
                toast.info(`Você agora vê o app como ${PERFIL_LABEL[p]}`, USUARIO_DEMO[p].nome)
              }}
              style={({ pressed }) => [
                { flexDirection: 'row', alignItems: 'center', gap: esp.md, padding: esp.md, borderRadius: raio.md, borderWidth: 1, borderColor: sel ? cor.escuro : cor.borda, backgroundColor: sel ? cor.superficieAlt : cor.superficie },
                pressed && { transform: [{ scale: 0.985 }] },
              ]}
            >
              <View style={{ flex: 1 }}>
                <T v="corpoForte" style={{ fontSize: 14 }}>
                  {PERFIL_LABEL[p]} <T v="pequeno">· {USUARIO_DEMO[p].nome}</T>
                </T>
                <T v="legenda">{PERFIL_DESCRICAO[p]}</T>
              </View>
              {sel && <Feather name="check" size={18} color={cor.texto} />}
            </Pressable>
          )
        })}
      </View>
    </Folha>
  )
}

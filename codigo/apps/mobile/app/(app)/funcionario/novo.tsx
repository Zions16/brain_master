import * as React from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { FUNCOES, TIPO_PAGAMENTO_LABEL, type TipoPagamento } from '@brain-master/demo'
import { useObras, useRepoMutation } from '@/data/hooks'
import { esp } from '@/constants/theme'
import { BarraAcao, Botao, Campo, Entrada, Marcador, Seletor, Tela } from '@/components/ui'
import { Restrito } from '@/components/domain/acesso'

import { MODO_DEMONSTRACAO } from '@/data'
import { EquipeReal } from '@/components/domain/EquipeReal'

export default function NovoFuncionario() {
  return MODO_DEMONSTRACAO ? <NovoFuncionarioDemo /> : <EquipeReal id="novo" />
}

function NovoFuncionarioDemo() {
  return (
    <Restrito area="funcionarioNovo">
      <Formulario />
    </Restrito>
  )
}

function Formulario() {
  const { data: obras } = useObras()
  const [nome, setNome] = React.useState('')
  const [funcao, setFuncao] = React.useState(FUNCOES[0])
  const [telefone, setTelefone] = React.useState('')
  const [tipo, setTipo] = React.useState<TipoPagamento>('POR_PRODUCAO')
  const [obraIds, setObraIds] = React.useState<string[]>([])
  const [tentou, setTentou] = React.useState(false)
  const salvar = useRepoMutation('salvarFuncionario', { sucesso: (f) => `${f.nome} cadastrado(a). Código de acesso: ${f.token_acesso}`, onSuccess: (f) => router.replace(`/funcionario/${f.id}`) })
  const erros = {
    nome: nome.trim().split(/\s+/).length < 2 ? 'Informe nome e sobrenome.' : undefined,
    obras: obraIds.length === 0 ? 'Vincule a pelo menos uma obra.' : undefined,
  }
  function enviar() {
    setTentou(true)
    if (Object.values(erros).some(Boolean)) return
    salvar.mutate([{ nome: nome.trim(), funcao, telefone: telefone.trim(), tipo_pagamento: tipo, obra_ids: obraIds }])
  }
  return (
    <View style={{ flex: 1 }}>
      <Tela rodape>
        <Campo rotulo="Nome completo" obrigatorio erro={tentou ? erros.nome : undefined}>
          <Entrada value={nome} onChangeText={setNome} autoComplete="name" placeholder="Nome e sobrenome" erro={tentou && !!erros.nome} accessibilityLabel="Nome completo" />
        </Campo>
        <Campo rotulo="Função">
          <Seletor titulo="Função" valor={funcao} aoMudar={setFuncao} opcoes={FUNCOES.map((f) => ({ valor: f, rotulo: f }))} />
        </Campo>
        <Campo rotulo="Telefone (WhatsApp)">
          <Entrada value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" placeholder="(81) 90000-0000" accessibilityLabel="Telefone" />
        </Campo>
        <Campo rotulo="Forma de pagamento">
          <Seletor titulo="Forma de pagamento" valor={tipo} aoMudar={setTipo} opcoes={(Object.keys(TIPO_PAGAMENTO_LABEL) as TipoPagamento[]).map((t) => ({ valor: t, rotulo: TIPO_PAGAMENTO_LABEL[t] }))} />
        </Campo>
        <Campo rotulo="Obras" obrigatorio erro={tentou ? erros.obras : undefined}>
          <View style={{ gap: esp.xs }}>
            {(obras ?? [])
              .filter((o) => o.status !== 'encerrada')
              .map((o) => (
                <Marcador key={o.id} marcado={obraIds.includes(o.id)} rotulo={o.nome} descricao={o.codigo} aoMudar={(v) => setObraIds((ids) => (v ? [...ids, o.id] : ids.filter((x) => x !== o.id)))} />
              ))}
          </View>
        </Campo>
        <View style={{ height: esp.xl }} />
      </Tela>
      <BarraAcao>
        <Botao titulo="Cancelar" variante="secundario" onPress={() => router.back()} style={{ flex: 1 }} />
        <Botao titulo="Cadastrar" carregando={salvar.isPending} onPress={enviar} style={{ flex: 1.6 }} />
      </BarraAcao>
    </View>
  )
}

import * as React from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { addDays, hojeISO, type Periodicidade } from '@brain-master/demo'
import { useRepoMutation, useUsuarios } from '@/data/hooks'
import { esp } from '@/constants/theme'
import { BarraAcao, Botao, Campo, Chips, Entrada, Segmentado, Seletor, Tela } from '@/components/ui'
import { lerNumero } from '@/components/domain/acoes'
import { Restrito } from '@/components/domain/acesso'

const TIPOS = ['Residencial', 'Comercial', 'Industrial', 'Institucional', 'Reforma', 'Infraestrutura']

export default function NovaObra() {
  return (
    <Restrito area="obraNova">
      <Formulario />
    </Restrito>
  )
}

function Formulario() {
  const { data: usuarios } = useUsuarios()
  const engenheiros = (usuarios ?? []).filter((u) => u.perfil === 'ENGENHEIRO')
  const hoje = hojeISO()
  const [f, setF] = React.useState({ nome: '', cliente: '', endereco: '', cidade: '', tipo: TIPOS[0], responsavel_id: '', valor: '', prazo: '180', periodicidade: 'semanal' as Periodicidade })
  const [tentou, setTentou] = React.useState(false)
  const salvar = useRepoMutation('salvarObra', { sucesso: (o) => `Obra ${o.nome} cadastrada`, onSuccess: (o) => router.replace(`/obra/${o.id}`) })
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))
  const valor = lerNumero(f.valor)
  const erros = {
    nome: f.nome.trim().length < 3 ? 'Informe o nome da obra.' : undefined,
    cliente: !f.cliente.trim() ? 'Informe o cliente.' : undefined,
    cidade: !f.cidade.trim() ? 'Informe a cidade.' : undefined,
    responsavel: !f.responsavel_id ? 'Escolha o engenheiro responsável.' : undefined,
    valor: !(valor > 0) ? 'Informe o valor do contrato.' : undefined,
  }
  function enviar() {
    setTentou(true)
    if (Object.values(erros).some(Boolean)) return
    salvar.mutate([{ nome: f.nome.trim(), cliente: f.cliente.trim(), endereco: f.endereco.trim(), cidade: f.cidade.trim(), tipo: f.tipo, data_inicio: hoje, data_prev_fim: addDays(hoje, Number(f.prazo)), valor_contrato: valor, periodicidade: f.periodicidade, responsavel_id: f.responsavel_id }])
  }
  return (
    <View style={{ flex: 1 }}>
      <Tela rodape>
        <Campo rotulo="Nome da obra" obrigatorio erro={tentou ? erros.nome : undefined}>
          <Entrada value={f.nome} onChangeText={set('nome')} placeholder="Ex.: Residencial Bela Vista" erro={tentou && !!erros.nome} accessibilityLabel="Nome da obra" />
        </Campo>
        <Campo rotulo="Cliente" obrigatorio erro={tentou ? erros.cliente : undefined}>
          <Entrada value={f.cliente} onChangeText={set('cliente')} placeholder="Contratante" erro={tentou && !!erros.cliente} accessibilityLabel="Cliente" />
        </Campo>
        <Campo rotulo="Tipo">
          <Chips valor={f.tipo} aoMudar={set('tipo')} opcoes={TIPOS.map((t) => ({ valor: t, rotulo: t }))} />
        </Campo>
        <Campo rotulo="Endereço">
          <Entrada value={f.endereco} onChangeText={set('endereco')} placeholder="Rua, número, bairro" accessibilityLabel="Endereço" />
        </Campo>
        <Campo rotulo="Cidade" obrigatorio erro={tentou ? erros.cidade : undefined}>
          <Entrada value={f.cidade} onChangeText={set('cidade')} placeholder="Cidade/UF" erro={tentou && !!erros.cidade} accessibilityLabel="Cidade" />
        </Campo>
        <Campo rotulo="Engenheiro responsável" obrigatorio erro={tentou ? erros.responsavel : undefined}>
          <Seletor titulo="Engenheiro responsável" valor={f.responsavel_id} erro={tentou && !!erros.responsavel} aoMudar={set('responsavel_id')} opcoes={engenheiros.map((u) => ({ valor: u.id, rotulo: u.nome, descricao: u.email }))} />
        </Campo>
        <Campo rotulo="Valor do contrato" obrigatorio erro={tentou ? erros.valor : undefined}>
          <Entrada value={f.valor} onChangeText={set('valor')} keyboardType="decimal-pad" prefixo="R$" placeholder="0,00" erro={tentou && !!erros.valor} accessibilityLabel="Valor do contrato" />
        </Campo>
        <Campo rotulo="Prazo previsto">
          <Chips valor={f.prazo} aoMudar={set('prazo')} opcoes={['90', '180', '365', '540'].map((d) => ({ valor: d, rotulo: `${d} dias` }))} />
        </Campo>
        <Campo rotulo="Pagamento da equipe" dica="Define o período usado no fechamento desta obra.">
          <Segmentado
            valor={f.periodicidade}
            aoMudar={set('periodicidade')}
            opcoes={[
              { valor: 'semanal', rotulo: 'Semanal' },
              { valor: 'quinzenal', rotulo: 'Quinzenal' },
              { valor: 'mensal', rotulo: 'Mensal' },
            ]}
          />
        </Campo>
        <View style={{ height: esp.xl }} />
      </Tela>
      <BarraAcao>
        <Botao titulo="Cancelar" variante="secundario" onPress={() => router.back()} style={{ flex: 1 }} />
        <Botao titulo="Cadastrar obra" carregando={salvar.isPending} onPress={enviar} style={{ flex: 1.6 }} />
      </BarraAcao>
    </View>
  )
}

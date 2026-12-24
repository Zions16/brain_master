import { MODO_DEMONSTRACAO } from '@/data'
import { MedicoesApi } from '@/components/domain/MedicoesApi'
import { useSessao } from '@/lib/sessao'
import * as React from 'react'
import { View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { addDays, brl, calcularValor, dataCurta, hojeISO, UNIDADE_LABEL } from '@brain-master/demo'
import { useFuncionarios, useObras, useRepoMutation, useServicos } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { Aviso, BarraAcao, Botao, Campo, Cartao, Chips, Entrada, Seletor, T, Tela } from '@/components/ui'
import { lerNumero } from '@/components/domain/acoes'
import { Restrito, usePerfil } from '@/components/domain/acesso'

export default function NovaMedicao() {
  const u = useSessao(s => s.usuario)
  const { obra } = useLocalSearchParams<{ obra?: string }>()
  return (
    <Restrito area="medicaoNova">
      {MODO_DEMONSTRACAO ? <Formulario /> : <MedicoesApi key={u?.empresa_id+':'+u?.id+':'+u?.perfil} inicial={obra} nova />}
    </Restrito>
  )
}

function Formulario() {
  const perfil = usePerfil()
  const params = useLocalSearchParams<{ obra?: string }>()
  const { data: obras } = useObras()
  const { data: funcionarios } = useFuncionarios()
  const [obra, setObra] = React.useState(params.obra ?? '')
  const { data: servicos } = useServicos(obra || undefined, !!obra)
  const [funcionario, setFuncionario] = React.useState('')
  const [servico, setServico] = React.useState('')
  const [quantidade, setQuantidade] = React.useState('')
  const hoje = hojeISO()
  const [data, setData] = React.useState(hoje)
  const [obs, setObs] = React.useState('')
  const [tentou, setTentou] = React.useState(false)

  const criar = useRepoMutation('criarMedicao', {
    sucesso: (m) => (m.status === 'ativa' ? `Medição #${m.numero} registrada e aprovada` : `Medição #${m.numero} enviada para aprovação`),
    onSuccess: (m) => router.replace(`/medicao/${m.id}`),
  })

  const obrasAtivas = (obras ?? []).filter((o) => o.status === 'ativa')
  const equipe = (funcionarios ?? []).filter((f) => f.ativo && f.obra_ids.includes(obra))
  const servicosAtivos = (servicos ?? []).filter((s) => s.ativo)
  const sv = servicosAtivos.find((s) => s.id === servico)
  const q = lerNumero(quantidade)
  const valor = sv && q > 0 ? calcularValor(q, sv.valor_pagamento) : 0

  const erros = {
    obra: !obra ? 'Escolha a obra.' : undefined,
    funcionario: !funcionario ? 'Escolha o funcionário.' : undefined,
    servico: !servico ? 'Escolha o serviço.' : undefined,
    quantidade: !(q > 0) ? 'Informe uma quantidade maior que zero.' : undefined,
  }

  function enviar() {
    setTentou(true)
    if (Object.values(erros).some(Boolean)) return
    criar.mutate([{ obra_id: obra, funcionario_id: funcionario, servico_id: servico, quantidade: q, data, observacao: obs }])
  }

  return (
    <View style={{ flex: 1 }}>
      <Tela rodape>
        {perfil === 'ENGENHEIRO' && (
          <Aviso tom="info" icone="info">
            Sua medição vai para aprovação do gestor antes de entrar no pagamento.
          </Aviso>
        )}
        <Campo rotulo="Obra" obrigatorio erro={tentou ? erros.obra : undefined}>
          <Seletor
            titulo="Obra"
            valor={obra}
            erro={tentou && !!erros.obra}
            aoMudar={(v) => {
              setObra(v)
              setFuncionario('')
              setServico('')
            }}
            opcoes={obrasAtivas.map((o) => ({ valor: o.id, rotulo: o.nome, descricao: `${o.codigo} · ${o.cidade}` }))}
          />
        </Campo>
        <Campo rotulo="Funcionário" obrigatorio erro={tentou ? erros.funcionario : undefined} dica={obra ? `${equipe.length} ativos nesta obra` : 'Escolha a obra primeiro.'}>
          <Seletor titulo="Funcionário" valor={funcionario} erro={tentou && !!erros.funcionario} desabilitado={!obra} aoMudar={setFuncionario} opcoes={equipe.map((f) => ({ valor: f.id, rotulo: f.nome, descricao: f.funcao }))} />
        </Campo>
        <Campo rotulo="Serviço" obrigatorio erro={tentou ? erros.servico : undefined}>
          <Seletor
            titulo="Serviço"
            valor={servico}
            erro={tentou && !!erros.servico}
            desabilitado={!obra}
            aoMudar={setServico}
            opcoes={servicosAtivos.map((s) => ({ valor: s.id, rotulo: s.nome, descricao: `${brl(s.valor_pagamento)}/${UNIDADE_LABEL[s.unidade_medida]} · ${s.categoria}` }))}
          />
        </Campo>
        <Campo rotulo="Quantidade executada" obrigatorio erro={tentou ? erros.quantidade : undefined} dica={sv ? `Preço vigente: ${brl(sv.valor_pagamento)}/${UNIDADE_LABEL[sv.unidade_medida]}` : undefined}>
          <Entrada value={quantidade} onChangeText={setQuantidade} keyboardType="decimal-pad" placeholder="0" sufixo={sv ? UNIDADE_LABEL[sv.unidade_medida] : undefined} erro={tentou && !!erros.quantidade} accessibilityLabel="Quantidade executada" />
        </Campo>
        <Campo rotulo="Data de execução">
          <Chips
            valor={data}
            aoMudar={setData}
            opcoes={Array.from({ length: 7 }).map((_, i) => {
              const d = addDays(hoje, -i)
              return { valor: d, rotulo: i === 0 ? 'Hoje' : i === 1 ? 'Ontem' : dataCurta(d) }
            })}
          />
        </Campo>
        <Campo rotulo="Observação" dica="Opcional. Ex.: pavimento, trecho ou condição do serviço.">
          <Entrada value={obs} onChangeText={setObs} multiline placeholder="Observação" accessibilityLabel="Observação" />
        </Campo>
        <Cartao escuro style={{ gap: 4 }}>
          <T v="pequeno" cor="#d4d4d8">
            Valor calculado
          </T>
          <T v="numeroGrande" cor={cor.textoInverso} style={{ fontSize: 30, lineHeight: 36 }}>
            {brl(valor)}
          </T>
          <T v="legenda" cor="#a1a1aa">
            Quantidade × preço vigente na data. Reajustes futuros não mudam este valor.
          </T>
        </Cartao>
        <View style={{ height: esp.xl }} />
      </Tela>
      <BarraAcao>
        <Botao titulo="Cancelar" variante="secundario" onPress={() => router.back()} style={{ flex: 1 }} />
        <Botao titulo={perfil === 'ENGENHEIRO' ? 'Enviar para aprovação' : 'Registrar medição'} carregando={criar.isPending} onPress={enviar} style={{ flex: 1.8 }} />
      </BarraAcao>
    </View>
  )
}

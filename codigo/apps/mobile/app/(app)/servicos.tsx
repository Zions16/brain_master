import * as React from 'react'
import { View } from 'react-native'
import { Stack, router } from 'expo-router'
import { brl, qtd, UNIDADE_LABEL, UNIDADE_NOME, type UnidadeMedida } from '@brain-master/demo'
import { useObras, useRepoMutation, useServicos } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { Botao, BotaoIcone, Busca, Campo, Carregando, Cartao, Chips, Entrada, ErroEstado, Folha, Seletor, Selo, T, Tela, Tocavel, Vazio } from '@/components/ui'
import { lerNumero } from '@/components/domain/acoes'
import { Restrito, usePerfil } from '@/components/domain/acesso'

import { MODO_DEMONSTRACAO } from '@/data'
import { useSessao } from '@/lib/sessao'
import { CatalogoApi } from '@/components/domain/CatalogoApi'

export default function Servicos() {
  const u=useSessao(s=>s.usuario)
  return (
    <Restrito area="servicos">
      {MODO_DEMONSTRACAO ? <Lista/> : <CatalogoApi key={u?.empresa_id+':'+u?.id+':'+u?.perfil}/>}
    </Restrito>
  )
}

function Lista() {
  const perfil = usePerfil()
  const { data, isLoading, error, refetch } = useServicos()
  const { data: obras } = useObras()
  const [obra, setObra] = React.useState('todas')
  const [busca, setBusca] = React.useState('')
  const [novo, setNovo] = React.useState(false)
  const lista = (data ?? []).filter((s) => (obra === 'todas' || s.obra_id === obra) && (!busca || `${s.nome} ${s.categoria}`.toLowerCase().includes(busca.toLowerCase())))
  const obrasComServico = (obras ?? []).filter((o) => (data ?? []).some((s) => s.obra_id === o.id))
  return (
    <>
      <Stack.Screen options={{ title: 'Serviços e preços', headerRight: perfil === 'GESTOR' ? () => <BotaoIcone icone="plus" rotulo="Novo serviço" onPress={() => setNovo(true)} /> : undefined }} />
      <Tela>
        <T v="pequeno">Preço pago ao funcionário por unidade produzida. Reajustes valem só para medições novas.</T>
        <Busca valor={busca} aoMudar={setBusca} placeholder="Buscar serviço ou categoria" />
        <Chips valor={obra} aoMudar={setObra} opcoes={[{ valor: 'todas', rotulo: 'Todas as obras' }, ...obrasComServico.map((o) => ({ valor: o.id, rotulo: o.nome }))]} />
        {isLoading ? (
          <Carregando />
        ) : error ? (
          <ErroEstado erro={error} aoTentar={refetch} />
        ) : lista.length === 0 ? (
          <Vazio icone="tool" titulo="Nenhum serviço encontrado" />
        ) : (
          <View style={{ gap: esp.sm }}>
            {lista.map((s) => (
              <Tocavel key={s.id} onPress={() => router.push(`/servico/${s.id}`)} accessibilityRole="button" accessibilityLabel={s.nome}>
                <Cartao style={{ gap: 6, padding: esp.md + 2, opacity: s.ativo ? 1 : 0.6 }}>
                  <View style={{ flexDirection: 'row', gap: esp.sm, alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <T v="corpoForte" style={{ fontSize: 14 }} numberOfLines={2}>
                        {s.nome}
                      </T>
                      <T v="legenda" numberOfLines={1}>
                        {s.categoria} · {s.obra_nome}
                      </T>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <T v="numero" style={{ fontSize: 15 }}>
                        {brl(s.valor_pagamento)}
                      </T>
                      <T v="legenda">por {UNIDADE_LABEL[s.unidade_medida]}</T>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: esp.sm, alignItems: 'center', flexWrap: 'wrap' }}>
                    {!s.ativo && <Selo>Inativo</Selo>}
                    {s.reajustes > 0 && (
                      <Selo tom="info" icone="trending-up">
                        {`${s.reajustes} ${s.reajustes === 1 ? 'reajuste' : 'reajustes'}`}
                      </Selo>
                    )}
                    <T v="legenda">
                      {qtd(s.executado, s.unidade_medida)} executados · {s.medicoes} medições
                    </T>
                  </View>
                </Cartao>
              </Tocavel>
            ))}
          </View>
        )}
      </Tela>
      <NovoServico aberta={novo} aoFechar={() => setNovo(false)} obras={(obras ?? []).filter((o) => o.status === 'ativa').map((o) => ({ valor: o.id, rotulo: o.nome }))} />
    </>
  )
}

const UNIDADES = Object.keys(UNIDADE_NOME) as UnidadeMedida[]

function NovoServico({ aberta, aoFechar, obras }: { aberta: boolean; aoFechar: () => void; obras: Array<{ valor: string; rotulo: string }> }) {
  const [f, setF] = React.useState({ obra_id: '', nome: '', categoria: 'Estrutura', unidade: 'M2' as UnidadeMedida, pagamento: '', cobranca: '', previsto: '' })
  const [tentou, setTentou] = React.useState(false)
  const criar = useRepoMutation('criarServico', {
    sucesso: (s) => `Serviço "${s.nome}" cadastrado`,
    onSuccess: (s) => {
      aoFechar()
      router.push(`/servico/${s.id}`)
    },
  })
  React.useEffect(() => {
    if (aberta) {
      setF({ obra_id: '', nome: '', categoria: 'Estrutura', unidade: 'M2', pagamento: '', cobranca: '', previsto: '' })
      setTentou(false)
    }
  }, [aberta])
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))
  const pg = lerNumero(f.pagamento)
  const erros = { obra: !f.obra_id ? 'Escolha a obra.' : undefined, nome: f.nome.trim().length < 3 ? 'Informe o nome.' : undefined, pagamento: !(pg > 0) ? 'Informe o preço pago.' : undefined }
  return (
    <Folha
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Novo serviço"
      descricao="Defina quanto o funcionário recebe por unidade produzida."
      rodape={
        <>
          <Botao titulo="Cancelar" variante="secundario" onPress={aoFechar} style={{ flex: 1 }} />
          <Botao
            titulo="Cadastrar"
            carregando={criar.isPending}
            style={{ flex: 1.4 }}
            onPress={() => {
              setTentou(true)
              if (Object.values(erros).some(Boolean)) return
              criar.mutate([{ obra_id: f.obra_id, nome: f.nome.trim(), categoria: f.categoria, unidade_medida: f.unidade, valor_pagamento: pg, valor_cobranca: lerNumero(f.cobranca) || 0, quantidade_prevista: lerNumero(f.previsto) || 0 }])
            }}
          />
        </>
      }
    >
      <Campo rotulo="Obra" obrigatorio erro={tentou ? erros.obra : undefined}>
        <Seletor titulo="Obra" valor={f.obra_id} aoMudar={set('obra_id')} opcoes={obras} erro={tentou && !!erros.obra} />
      </Campo>
      <Campo rotulo="Nome do serviço" obrigatorio erro={tentou ? erros.nome : undefined}>
        <Entrada value={f.nome} onChangeText={set('nome')} placeholder="Ex.: Reboco interno" erro={tentou && !!erros.nome} accessibilityLabel="Nome do serviço" />
      </Campo>
      <Campo rotulo="Categoria">
        <Chips valor={f.categoria} aoMudar={set('categoria')} opcoes={['Estrutura', 'Alvenaria', 'Revestimento', 'Instalações', 'Acabamento'].map((c) => ({ valor: c, rotulo: c }))} />
      </Campo>
      <Campo rotulo="Unidade de medida">
        <Seletor titulo="Unidade de medida" valor={f.unidade} aoMudar={set('unidade')} opcoes={UNIDADES.map((u) => ({ valor: u, rotulo: UNIDADE_NOME[u] }))} />
      </Campo>
      <Campo rotulo={`Preço pago ao funcionário (por ${UNIDADE_LABEL[f.unidade]})`} obrigatorio erro={tentou ? erros.pagamento : undefined}>
        <Entrada value={f.pagamento} onChangeText={set('pagamento')} keyboardType="decimal-pad" prefixo="R$" placeholder="0,00" erro={tentou && !!erros.pagamento} accessibilityLabel="Preço pago ao funcionário" />
      </Campo>
      <Campo rotulo={`Preço cobrado do cliente (por ${UNIDADE_LABEL[f.unidade]})`} dica="Usado no cálculo de margem.">
        <Entrada value={f.cobranca} onChangeText={set('cobranca')} keyboardType="decimal-pad" prefixo="R$" placeholder="0,00" accessibilityLabel="Preço cobrado do cliente" />
      </Campo>
      <Campo rotulo="Quantidade prevista" dica="Para acompanhar o avanço do serviço.">
        <Entrada value={f.previsto} onChangeText={set('previsto')} keyboardType="decimal-pad" sufixo={UNIDADE_LABEL[f.unidade]} placeholder="0" accessibilityLabel="Quantidade prevista" />
      </Campo>
      <T v="legenda" cor={cor.textoTerc}>
        Simulação: nada é enviado ao servidor.
      </T>
    </Folha>
  )
}

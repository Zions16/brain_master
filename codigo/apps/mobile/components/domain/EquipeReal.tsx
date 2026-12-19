import { router } from 'expo-router'
import {
  Tela,
  T,
  Botao,
  Campo,
  Entrada,
  Seletor,
  Cartao,
  Cabecalho,
  Carregando,
  ErroEstado,
  Aviso,
} from '@/components/ui'
import { useState } from 'react'
import { dadosEquipe, formasEquipe, type CadastroEquipe, type PessoaEquipe } from '@brain-master/api-client'
import { useEquipe } from '@/data/equipe'

type Props = { id?: string }
type Dados = ReturnType<typeof useEquipe>
function Formulario({ pessoa, fonte }: { pessoa?: PessoaEquipe; fonte: Dados }) {
  const { api, atualizar, consulta } = fonte
  const [nome, setNome] = useState(pessoa?.nome ?? '')
  const [funcao, setFuncao] = useState(pessoa?.funcao ?? '')
  const [tipo, setTipo] = useState<CadastroEquipe['tipo_pagamento']>(pessoa?.tipo_pagamento ?? 'POR_PRODUCAO')
  const [valor, setValor] = useState(String(pessoa?.valor_base ?? ''))
  const [obra, setObra] = useState('')
  const [inicio, setInicio] = useState('')
  const [vinculo, setVinculo] = useState('')
  const [fim, setFim] = useState('')
  const [motivo, setMotivo] = useState('')
  const [novo, setNovo] = useState<{ id: string; codigo: string }>()
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const obras = consulta.data?.obras ?? []
  const historico = consulta.data?.historico ?? []
  async function executar(acao: () => Promise<void>) {
    if (ocupado) return
    setOcupado(true)
    setErro('')
    setAviso('')
    try {
      await acao()
      await atualizar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
    } finally {
      setOcupado(false)
    }
  }
  function salvar() {
    return executar(async () => {
      if (pessoa?.valor_base != null && !valor.trim())
        throw new Error('Informe o valor base para manter ou alterar o cadastro.')
      const dados = dadosEquipe(nome, funcao, tipo, valor)
      if (pessoa) {
        await api.editar(pessoa.id, dados)
        setAviso('Cadastro atualizado.')
      } else {
        const criado = await api.criar(dados)
        setNovo({ id: criado.id, codigo: criado.codigo_acesso })
      }
    })
  }
  function alocar() {
    return executar(async () => {
      if (!pessoa || !obra || !inicio) throw new Error('Selecione a obra e informe o início.')
      await api.vincular(pessoa.id, obra, inicio)
      setInicio('')
      setObra('')
      setAviso('Alocação registrada.')
    })
  }
  function encerrar() {
    return executar(async () => {
      if (!pessoa || !fim || !motivo.trim()) throw new Error('Informe a data final e o motivo.')
      await api.encerrar(pessoa.id, vinculo, fim, motivo)
      setVinculo('')
      setAviso('Encerramento registrado.')
    })
  }
  const tipos = Object.keys(formasEquipe) as CadastroEquipe['tipo_pagamento'][]
  if (novo)
    return (
      <Cartao>
        <T>Funcionário cadastrado. Entregue este código agora, pois ele só aparece uma vez.</T>
        <T>{novo.codigo}</T>
        <Botao
          titulo="Vincular a uma obra"
          onPress={() => router.replace(('/funcionario/' + novo.id) as `/funcionario/${string}`)}
        />
      </Cartao>
    )
  return (
    <>
      <Cartao>
        <Campo rotulo="Nome completo">
          <Entrada accessibilityLabel="Nome completo" value={nome} onChangeText={setNome} maxLength={150} />
        </Campo>
        <Campo rotulo="Função">
          <Entrada accessibilityLabel="Função" value={funcao} onChangeText={setFuncao} maxLength={100} />
        </Campo>
        <Campo rotulo="Forma de pagamento">
          <Seletor
            titulo="Forma de pagamento"
            valor={tipo}
            aoMudar={setTipo}
            opcoes={tipos.map((t) => ({ valor: t, rotulo: formasEquipe[t] }))}
          />
        </Campo>
        <Campo rotulo="Valor base (R$)">
          <Entrada accessibilityLabel="Valor base" value={valor} onChangeText={setValor} keyboardType="decimal-pad" />
        </Campo>
        <Botao
          titulo={pessoa ? 'Salvar alterações' : 'Cadastrar funcionário'}
          desabilitado={ocupado}
          onPress={salvar}
        />
      </Cartao>
      {erro ? <Aviso>{erro}</Aviso> : null}
      {aviso ? <Aviso>{aviso}</Aviso> : null}
      {pessoa && (
        <>
          <T>Alocações e histórico</T>
          <Cartao>
            <Campo rotulo="Obra">
              <Seletor
                titulo="Obra"
                valor={obra}
                aoMudar={setObra}
                opcoes={obras.filter((o) => o.status === 'ativa').map((o) => ({ valor: o.id, rotulo: o.nome }))}
              />
            </Campo>
            <Campo rotulo="Início">
              <Entrada
                accessibilityLabel="Início"
                placeholder="AAAA-MM-DD"
                value={inicio}
                onChangeText={setInicio}
                maxLength={10}
              />
            </Campo>
            <Botao titulo="Vincular obra" desabilitado={ocupado} onPress={alocar} />
          </Cartao>
          {!historico.length && <T>Nenhuma alocação registrada.</T>}
          {historico.map((v) => (
            <Cartao key={v.id}>
              <T>{obras.find((o) => o.id === v.obra_id)?.nome ?? 'Obra indisponível'}</T>
              <T v="legenda">
                {v.inicio.split('-').reverse().join('/')} até{' '}
                {v.fim?.split('-').reverse().join('/') ?? 'data em aberto'}
              </T>
              {v.fim ? (
                <T>{v.motivo}</T>
              ) : vinculo === v.id ? (
                <>
                  <Campo rotulo="Último dia">
                    <Entrada
                      accessibilityLabel="Último dia"
                      placeholder="AAAA-MM-DD"
                      value={fim}
                      onChangeText={setFim}
                      maxLength={10}
                    />
                  </Campo>
                  <Campo rotulo="Motivo">
                    <Entrada accessibilityLabel="Motivo" value={motivo} onChangeText={setMotivo} maxLength={240} />
                  </Campo>
                  <Botao titulo="Confirmar encerramento" desabilitado={ocupado} onPress={encerrar} />
                  <Botao titulo="Cancelar" variante="secundario" onPress={() => setVinculo('')} />
                </>
              ) : (
                <Botao
                  titulo="Encerrar vínculo"
                  variante="secundario"
                  onPress={() => {
                    setVinculo(v.id)
                    setFim('')
                    setMotivo('')
                  }}
                />
              )}
            </Cartao>
          ))}
        </>
      )}
    </>
  )
}

export function EquipeReal({ id }: Props) {
  const fonte = useEquipe(id)
  const { consulta: q, gestor, acesso } = fonte
  const [busca, filtrar] = useState('')
  const lista =
    q.data?.lista.filter((f) => (f.nome + ' ' + (f.funcao ?? '')).toLowerCase().includes(busca.toLowerCase())) ?? []
  return (
    <Tela>
      <Cabecalho
        voltar
        titulo={id ? (id === 'novo' ? 'Novo funcionário' : (q.data?.pessoa?.nome ?? 'Funcionário')) : 'Funcionários'}
      />
      {!acesso ? (
        <Aviso>Acesso restrito à equipe da obra.</Aviso>
      ) : q.isError ? (
        <ErroEstado erro={q.error} aoTentar={q.refetch} />
      ) : !q.data ? (
        <Carregando />
      ) : !id ? (
        <>
          {gestor && <Botao titulo="Novo funcionário" onPress={() => router.push('/funcionario/novo')} />}
          <Entrada
            value={busca}
            onChangeText={filtrar}
            placeholder="Buscar por nome ou função"
            accessibilityLabel="Buscar funcionário"
          />
          {!lista.length && <T>Nenhum funcionário encontrado.</T>}
          {lista.map((f) => (
            <Cartao key={f.id}>
              <T>{f.nome}</T>
              <T v="legenda">
                {f.funcao || 'Sem função'} · {f.obra_ids?.length ?? 0} obra(s)
              </T>
              <Botao titulo="Ver cadastro" variante="secundario" onPress={() => router.push(`/funcionario/${f.id}`)} />
            </Cartao>
          ))}
        </>
      ) : gestor ? (
        <Formulario key={id} fonte={fonte} pessoa={q.data.pessoa} />
      ) : (
        <T>{q.data.pessoa?.funcao || 'Sem função'}</T>
      )}
    </Tela>
  )
}

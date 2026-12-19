'use client'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageHeader'
const campo = 'mt-1 block w-full rounded-lg border border-zinc-300 bg-white p-2.5 text-sm'
const bloco = 'rounded-xl border bg-white p-5 space-y-4 text-sm'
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
      <section className={bloco}>
        <h2 className="font-semibold">Funcionário cadastrado</h2>
        <p>Entregue o código abaixo ao funcionário. Ele só aparece agora.</p>
        <code className="block text-lg">{novo.codigo}</code>
        <Button asChild>
          <Link replace href={'/funcionarios/' + novo.id}>
            Vincular a uma obra
          </Link>
        </Button>
      </section>
    )
  return (
    <div className="space-y-5">
      <form
        className={bloco}
        onSubmit={(e) => {
          e.preventDefault()
          salvar()
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Nome completo
            <input className={campo} required maxLength={150} value={nome} onChange={(e) => setNome(e.target.value)} />
          </label>
          <label>
            Função
            <input className={campo} maxLength={100} value={funcao} onChange={(e) => setFuncao(e.target.value)} />
          </label>
          <label>
            Forma de pagamento
            <select className={campo} value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
              {tipos.map((t) => (
                <option key={t} value={t}>
                  {formasEquipe[t]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Valor base (R$)
            <input className={campo} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
          </label>
        </div>
        <Button disabled={ocupado} type="submit">
          {pessoa ? 'Salvar alterações' : 'Cadastrar funcionário'}
        </Button>
      </form>
      {erro && (
        <p role="alert" className="text-red-700">
          {erro}
        </p>
      )}
      {aviso && (
        <p role="status" className="text-emerald-800">
          {aviso}
        </p>
      )}
      {pessoa && (
        <section className={bloco}>
          <h2 className="text-lg font-semibold">Alocações e histórico</h2>
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              alocar()
            }}
          >
            <label>
              Obra
              <select className={campo} required value={obra} onChange={(e) => setObra(e.target.value)}>
                <option value="">Selecione</option>
                {obras
                  .filter((o) => o.status === 'ativa')
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nome}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Início
              <input
                className={campo}
                type="date"
                required
                value={inicio}
                onChange={(e) => setInicio(e.target.value)}
              />
            </label>
            <Button type="submit" disabled={ocupado}>
              Vincular obra
            </Button>
          </form>
          {!historico.length && <p>Nenhuma alocação registrada.</p>}
          {historico.map((v) => (
            <article className="space-y-2 border-t pt-4" key={v.id}>
              <strong>{obras.find((o) => o.id === v.obra_id)?.nome ?? 'Obra indisponível'}</strong>
              <p>
                {v.inicio.split('-').reverse().join('/')} até{' '}
                {v.fim?.split('-').reverse().join('/') ?? 'data em aberto'}
              </p>
              {v.fim ? (
                <p className="break-words">{v.motivo}</p>
              ) : vinculo === v.id ? (
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault()
                    encerrar()
                  }}
                >
                  <label className="block">
                    Último dia
                    <input
                      className={campo}
                      type="date"
                      min={v.inicio}
                      required
                      value={fim}
                      onChange={(e) => setFim(e.target.value)}
                    />
                  </label>
                  <label className="block">
                    Motivo
                    <input
                      className={campo}
                      required
                      maxLength={240}
                      value={motivo}
                      onChange={(e) => setMotivo(e.target.value)}
                    />
                  </label>
                  <Button type="submit" disabled={ocupado}>
                    Confirmar encerramento
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setVinculo('')}>
                    Cancelar
                  </Button>
                </form>
              ) : (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setVinculo(v.id)
                    setFim('')
                    setMotivo('')
                  }}
                >
                  Encerrar vínculo
                </Button>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  )
}

export function EquipeReal({ id }: Props) {
  const fonte = useEquipe(id)
  const { consulta: q, gestor, acesso } = fonte
  const [busca, filtrar] = useState('')
  if (!acesso) return <p>Acesso restrito à equipe da obra.</p>
  if (q.isError) return <Button onClick={() => q.refetch()}>Falha ao carregar. Tentar novamente</Button>
  if (!q.data) return <p role="status">Carregando equipe…</p>
  const p = q.data.pessoa
  const lista = q.data.lista.filter((f) =>
    (f.nome + ' ' + (f.funcao ?? '')).toLowerCase().includes(busca.toLowerCase())
  )
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title={id ? (p?.nome ?? 'Novo funcionário') : 'Funcionários'}
        actions={
          id ? (
            <Link href="/funcionarios">Voltar à equipe</Link>
          ) : gestor ? (
            <Button asChild>
              <Link href="/funcionarios/novo">Novo funcionário</Link>
            </Button>
          ) : null
        }
      />
      {!id ? (
        <section className={bloco}>
          <input
            className={campo}
            aria-label="Buscar funcionário"
            placeholder="Buscar por nome ou função"
            value={busca}
            onChange={(e) => filtrar(e.target.value)}
          />
          {!lista.length && <p>Nenhum funcionário encontrado.</p>}
          {lista.map((f) => (
            <Link
              className="flex flex-wrap justify-between gap-2 border-t py-3 hover:underline"
              href={'/funcionarios/' + f.id}
              key={f.id}
            >
              <strong>{f.nome}</strong>
              <span>
                {f.funcao || 'Sem função'} · {f.obra_ids?.length ?? 0} obra(s)
              </span>
            </Link>
          ))}
        </section>
      ) : gestor ? (
        <Formulario key={id} pessoa={p} fonte={fonte} />
      ) : (
        <p>{p?.funcao || 'Sem função'}</p>
      )}
    </div>
  )
}

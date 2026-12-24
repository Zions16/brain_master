import { periodoLote } from '@brain-master/api-client'
import { useState } from 'react'
import { useRevisao } from '@/data/revisao-api'
import { reaisPessoais as reais } from '@brain-master/api-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/form'
export function RevisaoApi({ id }: { id: string }) {
  const [aberto, abrir] = useState(false)
  return aberto ? (
    <Conferencia id={id} sair={() => abrir(false)} />
  ) : (
    <Button className="max-w-full whitespace-normal" onClick={() => abrir(true)}>
      Conferir lote
    </Button>
  )
}
function Conferencia({ id, sair }: { id: string; sair: () => void }) {
  const a = useRevisao(id)
  const dados = a.consulta.data
  const resumo = a.resumo
  function conta(pessoa: string | null, valor: string, titulo: string) {
    const opcoes = a.contas(pessoa)
    if (a.aprovado)
      return (
        <p>
          {titulo} · {opcoes.find((o) => o.valor === valor)?.rotulo ?? 'Conta indisponível'}
        </p>
      )
    const c = a.cadastro
    if (c && c.pessoa === pessoa)
      return (
        <>
          <p>{titulo} · Use apenas dados de teste. O cadastro não habilita transferências.</p>
          {!a.fixo && (
            <label className="block">
              Buscar instituição por nome, código ou ISPB
              <input
                autoComplete="off"
                className="block w-full rounded-lg border p-2"
                disabled={a.ocupado}
                maxLength={80}
                value={c.busca}
                onChange={(e) => a.editarConta({ ...c, busca: e.target.value, banco_ispb: '' })}
              />
            </label>
          )}
          <label className="block">
            Instituição
            <select
              className="block w-full rounded-lg border bg-white p-2"
              disabled={a.ocupado}
              value={c.banco_ispb}
              onChange={(e) => a.editarConta({ ...c, banco_ispb: e.target.value })}
            >
              <option value="">Selecione</option>
              {a.bancos.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Tipo de conta
            <select
              className="block w-full rounded-lg border bg-white p-2"
              disabled={a.ocupado}
              value={c.tipo}
              onChange={(e) => a.editarConta({ ...c, tipo: e.target.value as typeof c.tipo })}
            >
              {[
                { valor: 'corrente' as const, rotulo: 'Corrente' },
                { valor: 'poupanca' as const, rotulo: 'Poupança' },
              ].map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Agência
            <input
              autoComplete="off"
              className="block w-full rounded-lg border p-2"
              disabled={a.ocupado}
              maxLength={8}
              value={c.agencia}
              onChange={(e) => a.editarConta({ ...c, agencia: e.target.value })}
            />
          </label>
          <label className="block">
            Número da conta
            <input
              autoComplete="off"
              className="block w-full rounded-lg border p-2"
              disabled={a.ocupado}
              maxLength={20}
              value={c.numero}
              onChange={(e) => a.editarConta({ ...c, numero: e.target.value })}
            />
          </label>
          <label className="block">
            Dígito
            <input
              autoComplete="off"
              className="block w-full rounded-lg border p-2"
              disabled={a.ocupado}
              maxLength={1}
              value={c.digito}
              onChange={(e) => a.editarConta({ ...c, digito: e.target.value })}
            />
          </label>
          <label className="block">
            Tipo de chave Pix
            <select
              className="block w-full rounded-lg border p-2"
              disabled={a.ocupado}
              value={c.tipoPix}
              onChange={(e) => a.editarConta({ ...c, tipoPix: e.target.value, pix: '' })}
            >
              {a.tiposPix.map((o) => (
                <option key={o.valor}>{o.valor}</option>
              ))}
            </select>
          </label>
          {c.tipoPix !== 'Sem Pix' && (
            <label className="block">
              Chave Pix
              <input
                className="block w-full rounded-lg border p-2"
                autoComplete="off"
                disabled={a.ocupado}
                value={c.pix}
                placeholder={c.tipoPix === 'Telefone' ? '+55 com DDD' : 'Sem espaços ou máscara'}
                onChange={(e) => a.editarConta({ ...c, pix: e.target.value })}
              />
            </label>
          )}
          {a.erroConta && <p>{a.erroConta}</p>}
          <Button disabled={a.ocupado} onClick={a.salvarConta}>
            {'Salvar conta'}
          </Button>
          <Button disabled={a.ocupado} onClick={() => a.editarConta(undefined)}>
            {'Cancelar cadastro'}
          </Button>
        </>
      )
    const adicionar = (
      <Button disabled={a.ocupado || !!c} onClick={() => a.abrirConta(pessoa)}>
        {'Cadastrar ' + titulo.toLowerCase()}
      </Button>
    )
    if (!opcoes.length)
      return (
        <>
          <p>{titulo} · Nenhuma conta cadastrada.</p>
          {adicionar}
        </>
      )
    const mudar = (v: string) => a.atualizar(pessoa ?? '', 'conta_id', v)
    return (
      <>
        <label className="block min-w-0">
          {titulo}
          <select
            className="block w-full rounded-lg border bg-white p-2"
            disabled={a.ocupado || !!a.cadastro}
            value={valor}
            onChange={(e) => mudar(e.target.value)}
          >
            <option value="">Selecione</option>
            {opcoes.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </label>
        {adicionar}
      </>
    )
  }
  function campo(pessoa: string, k: 'desconto' | 'adiantamento' | 'motivo', titulo: string) {
    const mudar = (v: string) => a.atualizar(pessoa, k, v)
    return (
      <label className="block">
        {titulo}
        <Input
          disabled={a.ocupado || !!a.cadastro}
          maxLength={k === 'motivo' ? 240 : 16}
          inputMode={k === 'motivo' ? 'text' : 'decimal'}
          value={a.ajuste(pessoa)[k]}
          onChange={(e) => mudar(e.target.value)}
        />
      </label>
    )
  }
  return (
    <section className="w-full min-w-0 space-y-3 rounded-xl border bg-white p-3 text-sm break-words [&>p:first-child]:font-semibold">
      <Button
        className="max-w-full whitespace-normal"
        disabled={a.ocupado || !!a.cadastro}
        onClick={sair}
      >
        Fechar detalhes
      </Button>
      {a.consulta.error ? (
        <Button className="max-w-full whitespace-normal" onClick={() => a.consulta.refetch()}>
          Tentar carregar novamente
        </Button>
      ) : !dados ? (
        <p>Carregando lote…</p>
      ) : (
        <>
          <p>
            {a.aprovado ? 'Folha aprovada' : 'Conferência da folha'} · {periodoLote(dados.lote)}
          </p>
          <p>A aprovação registra os valores e não realiza transferências.</p>
          {conta(null, resumo?.origem ?? a.origem, 'Conta da empresa')}
          {dados.lote.previa.funcionarios.map((p) => {
            const pessoa = p.funcionario_id
            const item = resumo?.itens.find((i) => i.funcionario_id === pessoa)
            return (
              <section
                className="w-full min-w-0 space-y-3 rounded-xl border bg-white p-3 text-sm break-words [&>p:first-child]:font-semibold"
                key={pessoa}
              >
                <p>
                  {p.nome} · Bruto {reais(p.bruto)}
                </p>
                {conta(pessoa, item?.conta_id ?? a.ajuste(pessoa).conta_id, 'Conta de ' + p.nome)}
                {!a.aprovado && (
                  <>
                    {campo(pessoa, 'desconto', 'Outros descontos (R$)')}
                    {campo(pessoa, 'adiantamento', 'Adiantamento (R$)')}
                    {campo(pessoa, 'motivo', 'Motivo das deduções')}
                  </>
                )}
                {item && (
                  <>
                    <p>
                      Deduções {reais(item.desconto)} · Adiantamento incluído{' '}
                      {reais(item.adiantamento ?? '0.00')}
                    </p>
                    {!!item.motivo && <p>{item.motivo}</p>}
                    <p>Líquido individual · {reais(item.liquido)}</p>
                    {a.aprovado?.criado_em && (
                      <Button disabled={a.ocupado || !!a.cadastro} onClick={() => a.emitir(pessoa)}>
                        Baixar demonstrativo
                      </Button>
                    )}
                  </>
                )}
              </section>
            )
          })}
          {!!a.erro && <p>{a.erro}</p>}
          {resumo && (
            <section className="w-full min-w-0 space-y-3 rounded-xl border bg-white p-3 text-sm break-words [&>p:first-child]:font-semibold">
              <p>Bruto · {reais(resumo.bruto)}</p>
              <p>Deduções · {reais(resumo.descontos)}</p>
              <p>Líquido do lote · {reais(resumo.liquido)}</p>
            </section>
          )}
          {a.aprovado && (
            <section className="space-y-3 rounded-xl border bg-slate-50 p-3">
              <p>Simulação bancária · Nenhum envio ou pagamento real.</p>
              {!dados.lote.simulacao ? (
                <Button disabled={a.ocupado} onClick={() => a.simular()}>
                  Simular remessa
                </Button>
              ) : (
                dados.lote.simulacao.map(({ referencia, funcionario_id, liquido, estado }) => (
                  <section key={referencia}>
                    <p>
                      {
                        dados.lote.previa.funcionarios.find(
                          (p) => p.funcionario_id === funcionario_id
                        )?.nome
                      }{' '}
                      · {reais(liquido)} · Ref. {referencia.slice(0, 8)}
                    </p>
                    <p>Retorno simulado · {estado}</p>
                    {estado === 'pendente' && (
                      <>
                        <Button
                          disabled={a.ocupado}
                          onClick={() =>
                            a.simular({ referencia, funcionario_id, liquido, estado: 'aceito' })
                          }
                        >
                          Simular aceite
                        </Button>
                        <Button
                          disabled={a.ocupado}
                          onClick={() =>
                            a.simular({ referencia, funcionario_id, liquido, estado: 'rejeitado' })
                          }
                        >
                          Simular rejeição
                        </Button>
                      </>
                    )}
                  </section>
                ))
              )}
            </section>
          )}
          {a.aprovado?.criado_em && (
            <Button disabled={a.ocupado || !!a.cadastro} onClick={() => a.emitir()}>
              Baixar relatório
            </Button>
          )}
          {dados.lote.reversoes.map((r) => (
            <p key={r.id}>
              Aprovação revertida em {new Date(r.criado_em).toLocaleString('pt-BR')} · {r.motivo}
            </p>
          ))}
          {a.aprovado?.criado_em &&
            (a.reabrindo ? (
              <>
                <p>
                  Reabrir exige conferir todas as contas e deduções novamente. Esta ação não estorna
                  transferências.
                </p>
                <label className="block">
                  Motivo da reversão
                  <Input
                    value={a.motivo}
                    onChange={(e) => a.justificar(e.target.value)}
                    disabled={a.ocupado || !!a.cadastro}
                    maxLength={240}
                  />
                </label>
                <Button disabled={a.ocupado || !!a.cadastro} onClick={a.reverter}>
                  Confirmar reversão
                </Button>
                <Button disabled={a.ocupado || !!a.cadastro} onClick={() => a.reabrir(false)}>
                  Cancelar
                </Button>
              </>
            ) : (
              <Button disabled={a.ocupado || !!a.cadastro} onClick={() => a.reabrir(true)}>
                Reabrir conferência
              </Button>
            ))}
          {!a.aprovado &&
            (resumo ? (
              <Button
                className="max-w-full whitespace-normal"
                disabled={a.ocupado || !!a.cadastro}
                onClick={() => a.enviar(true)}
              >
                Confirmar aprovação da folha
              </Button>
            ) : (
              <Button
                className="max-w-full whitespace-normal"
                disabled={a.ocupado || !!a.cadastro}
                onClick={() => a.enviar(false)}
              >
                Conferir líquido
              </Button>
            ))}
        </>
      )}
    </section>
  )
}

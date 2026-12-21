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
    if (!opcoes.length) return <p>{titulo} · Nenhuma conta cadastrada.</p>
    const mudar = (v: string) => a.atualizar(pessoa ?? '', 'conta_id', v)
    return (
      <label className="block min-w-0">
        {titulo}
        <select
          className="block w-full rounded-lg border bg-white p-2"
          disabled={a.ocupado}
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
    )
  }
  function campo(pessoa: string, k: 'desconto' | 'adiantamento' | 'motivo', titulo: string) {
    const mudar = (v: string) => a.atualizar(pessoa, k, v)
    return (
      <label className="block">
        {titulo}
        <Input
          disabled={a.ocupado}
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
      <Button className="max-w-full whitespace-normal" disabled={a.ocupado} onClick={sair}>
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
            {a.aprovado ? 'Folha aprovada' : 'Conferência da folha'} ·{' '}
            {periodoLote(dados.lote)}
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
                      <Button disabled={a.ocupado} onClick={() => a.emitir(pessoa)}>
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
          {a.aprovado?.criado_em && (
            <Button disabled={a.ocupado} onClick={() => a.emitir()}>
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
                    disabled={a.ocupado}
                    maxLength={240}
                  />
                </label>
                <Button disabled={a.ocupado} onClick={a.reverter}>
                  Confirmar reversão
                </Button>
                <Button disabled={a.ocupado} onClick={() => a.reabrir(false)}>
                  Cancelar
                </Button>
              </>
            ) : (
              <Button disabled={a.ocupado} onClick={() => a.reabrir(true)}>
                Reabrir conferência
              </Button>
            ))}
          {!a.aprovado &&
            (resumo ? (
              <Button
                className="max-w-full whitespace-normal"
                disabled={a.ocupado}
                onClick={() => a.enviar(true)}
              >
                Confirmar aprovação da folha
              </Button>
            ) : (
              <Button
                className="max-w-full whitespace-normal"
                disabled={a.ocupado}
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

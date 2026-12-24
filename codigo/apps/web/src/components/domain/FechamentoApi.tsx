import { useFechamento } from '@/data/fechamento-api'
import { mesVizinho, reaisPessoais as reais } from '@brain-master/api-client'
import { Button } from '@/components/ui/button'
export function FechamentoApi({ aoFechar }: { aoFechar: () => void }) {
  const a = useFechamento(aoFechar)
  return (
    <section className="space-y-3 break-words rounded-xl border bg-white p-4 text-sm [&>p:first-child]:font-semibold">
      <p>Fechamento da folha</p>
      <p>
        Somente medições aprovadas e ainda sem pagamento entram no lote. Fechar não envia dinheiro
        ao banco.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={a.ocupado || a.mes === '1000-01'}
          onClick={() => a.mudar(mesVizinho(a.mes, -1))}
        >
          Mês anterior
        </Button>
        <p>{a.mes.split('-').reverse().join('/')}</p>
        <Button
          disabled={a.ocupado || a.mes === '9999-12'}
          onClick={() => a.mudar(mesVizinho(a.mes, 1))}
        >
          Próximo mês
        </Button>
        <label className="grid gap-1">
          Periodicidade
          <select
            aria-label="Periodicidade"
            className="rounded-md border p-2"
            disabled={a.ocupado}
            value={a.tipo}
            onChange={(e) => a.mudarTipo(e.target.value)}
          >
            {a.frequencias.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.rotulo}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          Período
          <select
            aria-label="Período"
            className="rounded-md border p-2"
            disabled={a.ocupado}
            value={a.inicio}
            onChange={(e) => a.mudarInicio(e.target.value)}
          >
            {a.periodos.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.rotulo}
              </option>
            ))}
          </select>
        </label>
        {a.tipo === 'semanal' && <p>A semana aparece no mês da segunda-feira.</p>}{' '}
        <Button disabled={a.ocupado} onClick={a.consultar}>
          Consultar prévia
        </Button>
      </div>
      {a.erro && <p>{a.erro.message}</p>}
      {a.lote && <p>Lote fechado · {a.lote.slice(0, 8)}</p>}
      {a.dados &&
        (a.dados.funcionarios.length ? (
          <>
            {a.dados.funcionarios.map((p) => (
              <section
                className="space-y-3 break-words rounded-xl border bg-white p-4 text-sm [&>p:first-child]:font-semibold"
                key={p.funcionario_id}
              >
                <p>
                  {p.nome} · {reais(p.bruto)}
                </p>
                {p.obras.map((o) => (
                  <p key={o.obra_id}>
                    {o.nome} · Medições {o.medicoes} · {reais(o.bruto)}
                  </p>
                ))}
              </section>
            ))}
            <p>Bruto do lote · {reais(a.dados.total_bruto)}</p>
            <Button variant="primary" disabled={a.ocupado} onClick={a.confirmar}>
              Confirmar fechamento
            </Button>
          </>
        ) : (
          <p>Nenhuma medição disponível para fechar.</p>
        ))}
    </section>
  )
}

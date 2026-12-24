import { useFechamento } from '@/data/fechamento-api'
import { mesVizinho, reaisPessoais as reais } from '@brain-master/api-client'
import { Cartao, T, Botao, Campo, Seletor } from '@/components/ui'
export function FechamentoApi({ aoFechar }: { aoFechar: () => void }) {
  const a = useFechamento(aoFechar)
  return (
    <Cartao>
      <T>Fechamento da folha</T>
      <T>
        Somente medições aprovadas e ainda sem pagamento entram no lote. Fechar não envia dinheiro
        ao banco.
      </T>
      <Botao
        titulo="Mês anterior"
        desabilitado={a.ocupado || a.mes === '1000-01'}
        onPress={() => a.mudar(mesVizinho(a.mes, -1))}
      />
      <T>{a.mes.split('-').reverse().join('/')}</T>
      <Botao
        titulo="Próximo mês"
        desabilitado={a.ocupado || a.mes === '9999-12'}
        onPress={() => a.mudar(mesVizinho(a.mes, 1))}
      />
      <Campo rotulo="Periodicidade">
        <Seletor
          titulo="Periodicidade"
          valor={a.tipo}
          opcoes={a.frequencias}
          desabilitado={a.ocupado}
          aoMudar={a.mudarTipo}
        />
      </Campo>
      <Campo rotulo="Período">
        <Seletor
          titulo="Período"
          valor={a.inicio}
          opcoes={a.periodos}
          desabilitado={a.ocupado}
          aoMudar={a.mudarInicio}
        />
      </Campo>
      {a.tipo === 'semanal' && <T>A semana aparece no mês da segunda-feira.</T>}{' '}
      <Botao titulo="Consultar prévia" desabilitado={a.ocupado} onPress={a.consultar} />
      {a.erro && <T>{a.erro.message}</T>}
      {a.lote && <T>Lote fechado · {a.lote.slice(0, 8)}</T>}
      {a.dados &&
        (a.dados.funcionarios.length ? (
          <>
            {a.dados.funcionarios.map((p) => (
              <Cartao key={p.funcionario_id}>
                <T>
                  {p.nome} · {reais(p.bruto)}
                </T>
                {p.obras.map((o) => (
                  <T key={o.obra_id}>
                    {o.nome} · Medições {o.medicoes} · {reais(o.bruto)}
                  </T>
                ))}
              </Cartao>
            ))}
            <T>Bruto do lote · {reais(a.dados.total_bruto)}</T>
            <Botao titulo="Confirmar fechamento" desabilitado={a.ocupado} onPress={a.confirmar} />
          </>
        ) : (
          <T>Nenhuma medição disponível para fechar.</T>
        ))}
    </Cartao>
  )
}

import { useCampo } from '@/data/painel-campo'
import { View } from 'react-native'
import { router } from 'expo-router'
import {
  Tela,
  T,
  Cartao,
  Indicador,
  GradeIndicadores,
  Progresso,
  Cabecalho,
  Botao,
} from '@/components/ui'
export function PainelCampoApi() {
  const q = useCampo()
  const d = q.data
  return (
    <Tela abas>
      <Cabecalho titulo="Painel de campo" subtitulo="Produção e equipe das suas obras" />
      <Botao titulo="Atualizar painel" desabilitado={q.isFetching} onPress={() => q.refetch()} />
      {q.error ? (
        <T>Não foi possível carregar o painel. Tente atualizar.</T>
      ) : q.isLoading ? (
        <T>Carregando obras…</T>
      ) : !d ? (
        <T>Acesso exclusivo do engenheiro.</T>
      ) : !d.obras.length ? (
        <T>Nenhuma obra vinculada em aberto.</T>
      ) : (
        <>
          <GradeIndicadores>
            <Indicador rotulo="Obras vinculadas" valor={String(d.obras.length)} icone="briefcase" />
            <Indicador rotulo="Medições hoje" valor={String(d.hoje)} icone="clipboard" />
            <Indicador rotulo="Aguardando aprovação" valor={String(d.pendentes)} icone="clock" />
            <Indicador rotulo="Equipe em campo" valor={String(d.equipe)} icone="users" />
          </GradeIndicadores>
          <View>
            {d.obras.map((o) => (
              <Cartao key={o.id}>
                <T>{o.nome}</T>
                <T>
                  {o.status} · Equipe {o.equipe} · Pendências {o.pendentes}
                </T>
                <T>
                  Avanço físico ·{' '}
                  {o.avanco_fisico == null
                    ? 'Não informado'
                    : String(o.avanco_fisico).replace('.', ',') + '%'}
                </T>
                {o.avanco_fisico != null && <Progresso valor={o.avanco_fisico} rotulo={o.nome} />}
                <Botao
                  titulo="Registrar medição"
                  onPress={() => router.push({ pathname: '/medicao/nova', params: { obra: o.id } })}
                />
              </Cartao>
            ))}
          </View>
          <Cartao>
            <T>Hoje e pendências · 12 mais recentes</T>
            {!d.recentes.length && <T>Sem lançamentos hoje ou pendências.</T>}
            {d.recentes.map((m) => (
              <T key={m.id}>
                {m.data.split('-').reverse().join('/')} · {m.obra} · {m.funcionario} · {m.servico} ·{' '}
                {String(m.quantidade).replace('.', ',')} {m.unidade} ·{' '}
                {m.status === 'ativa' ? 'Aprovada' : 'Aguardando aprovação'}
              </T>
            ))}
            <Botao titulo="Ver medições" onPress={() => router.push('/medicoes')} />
          </Cartao>
          <Cartao>
            <T>Produção aprovada por semana</T>
            {d.semanas.map((s) => (
              <T key={s.inicio}>
                Semana de {s.inicio.split('-').reverse().join('/')} · R$ {s.total.replace('.', ',')}
              </T>
            ))}
          </Cartao>
          <Cartao>
            <T>Últimas decisões sobre suas medições</T>
            {!d.decisoes.length && <T>Nenhuma decisão registrada.</T>}
            {d.decisoes.map((r, i) => (
              <T key={r.data_alteracao + i}>
                {r.obra} · {r.funcionario} · {r.situacao === 'ativa' ? 'Aprovada' : 'Cancelada'} ·{' '}
                {r.motivo}
              </T>
            ))}
          </Cartao>
        </>
      )}
    </Tela>
  )
}

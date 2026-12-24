// Folhas de ação com as regras visíveis ao usuário:
// - correção cria NOVA medição e exige motivo (RN-002/003), nada é apagado;
// - pagamento realizado não pode ser desfeito (RN-011): exige confirmação explícita.
import * as React from 'react'
import { View } from 'react-native'
import { brl, calcularValor, hojeISO, addDays, dataCurta, MOTIVO_MIN, motivoValido, qtd, UNIDADE_LABEL, type MedicaoView } from '@brain-master/demo'
import { useRepoMutation } from '@/data/hooks'
import { cor, esp } from '@/constants/theme'
import { Aviso, Botao, Campo, Cartao, Chips, Entrada, Folha, Marcador, Pares, Segmentado, T } from '@/components/ui'

export function lerNumero(txt: string): number {
  const n = Number(txt.replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

export function CorrecaoFolha({ m, aberta, aoFechar, aoCorrigir }: { m: MedicaoView; aberta: boolean; aoFechar: () => void; aoCorrigir?: (novaId: string) => void }) {
  const [quantidade, setQuantidade] = React.useState('')
  const [motivo, setMotivo] = React.useState('')
  const [tentou, setTentou] = React.useState(false)
  const corrigir = useRepoMutation('corrigirMedicao', {
    sucesso: (r) => `Correção registrada: medição #${r.numero} substitui a #${m.numero}`,
    onSuccess: (r) => {
      aoFechar()
      aoCorrigir?.(r.id)
    },
  })
  React.useEffect(() => {
    if (aberta) {
      setQuantidade(String(m.quantidade).replace('.', ','))
      setMotivo('')
      setTentou(false)
    }
  }, [aberta, m.quantidade])
  const q = lerNumero(quantidade)
  const erroQtd = !(q > 0) ? 'Informe uma quantidade maior que zero.' : q === m.quantidade ? 'A quantidade corrigida é igual à original.' : undefined
  const erroMotivo = !motivoValido(motivo) ? `Explique o motivo (mínimo ${MOTIVO_MIN} caracteres).` : undefined
  const enviar = () => {
    setTentou(true)
    if (erroQtd || erroMotivo) return
    corrigir.mutate([m.id, { quantidade: q, motivo }])
  }
  return (
    <Folha
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={`Corrigir medição #${m.numero}`}
      descricao="A original continua no histórico como corrigida. Uma nova medição a substitui."
      rodape={
        <>
          <Botao titulo="Voltar" variante="secundario" onPress={aoFechar} style={{ flex: 1 }} />
          <Botao titulo="Registrar correção" variante="escuro" onPress={enviar} carregando={corrigir.isPending} style={{ flex: 1.4 }} />
        </>
      }
    >
      <Cartao style={{ backgroundColor: cor.superficieAlt, borderWidth: 0, shadowOpacity: 0, elevation: 0 }}>
        <Pares
          itens={[
            { rotulo: 'Funcionário', valor: m.funcionario_nome },
            { rotulo: 'Serviço', valor: m.servico_nome },
            { rotulo: 'Registrado', valor: `${qtd(m.quantidade, m.unidade)} · ${brl(m.valor_calculado)}` },
          ]}
        />
      </Cartao>
      <Campo rotulo="Quantidade correta" obrigatorio erro={tentou ? erroQtd : undefined} dica={`Preço mantido da data original: ${brl(m.valor_unitario)}/${UNIDADE_LABEL[m.unidade]}`}>
        <Entrada value={quantidade} onChangeText={setQuantidade} keyboardType="decimal-pad" sufixo={UNIDADE_LABEL[m.unidade]} erro={tentou && !!erroQtd} accessibilityLabel="Quantidade correta" />
      </Campo>
      {q > 0 && q !== m.quantidade && (
        <Aviso tom="neutro" icone="repeat" titulo={`Novo valor: ${brl(calcularValor(q, m.valor_unitario))}`}>
          {`Diferença de ${brl(calcularValor(q, m.valor_unitario) - m.valor_calculado)} em relação à original.`}
        </Aviso>
      )}
      <Campo rotulo="Motivo da correção" obrigatorio erro={tentou ? erroMotivo : undefined} dica="Fica registrado no histórico da medição.">
        <Entrada value={motivo} onChangeText={setMotivo} multiline placeholder="Ex.: remedição em campo após conferência da fiscalização" erro={tentou && !!erroMotivo} accessibilityLabel="Motivo da correção" />
      </Campo>
    </Folha>
  )
}

/** Motivo obrigatório para rejeitar, cancelar medição ou cancelar pagamento. */
export function MotivoFolha({
  aberta,
  aoFechar,
  titulo,
  descricao,
  rotuloBotao,
  carregando,
  aoConfirmar,
}: {
  aberta: boolean
  aoFechar: () => void
  titulo: string
  descricao: string
  rotuloBotao: string
  carregando?: boolean
  aoConfirmar: (motivo: string) => void
}) {
  const [motivo, setMotivo] = React.useState('')
  const [tentou, setTentou] = React.useState(false)
  React.useEffect(() => {
    if (aberta) {
      setMotivo('')
      setTentou(false)
    }
  }, [aberta])
  const erro = !motivoValido(motivo) ? `Informe o motivo (mínimo ${MOTIVO_MIN} caracteres).` : undefined
  return (
    <Folha
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={titulo}
      descricao={descricao}
      rodape={
        <>
          <Botao titulo="Voltar" variante="secundario" onPress={aoFechar} style={{ flex: 1 }} />
          <Botao
            titulo={rotuloBotao}
            variante="perigo"
            carregando={carregando}
            style={{ flex: 1.4 }}
            onPress={() => {
              setTentou(true)
              if (!erro) aoConfirmar(motivo)
            }}
          />
        </>
      }
    >
      <Campo rotulo="Motivo" obrigatorio erro={tentou ? erro : undefined}>
        <Entrada value={motivo} onChangeText={setMotivo} multiline placeholder="Descreva o motivo" erro={tentou && !!erro} accessibilityLabel="Motivo" autoFocus />
      </Campo>
    </Folha>
  )
}

const FORMAS = ['Pix', 'Transferência', 'Dinheiro'] as const

export function PagarFolha({
  pagamento,
  aberta,
  aoFechar,
}: {
  pagamento: { id: string; valor_total: number; funcionario_nome?: string; obra_nome?: string; periodo_inicio: string; periodo_fim: string }
  aberta: boolean
  aoFechar: () => void
}) {
  const [forma, setForma] = React.useState<(typeof FORMAS)[number]>('Pix')
  const [data, setData] = React.useState(hojeISO())
  const [obs, setObs] = React.useState('')
  const [ciente, setCiente] = React.useState(false)
  const pagar = useRepoMutation('realizarPagamento', { sucesso: 'Pagamento marcado como realizado', onSuccess: aoFechar })
  React.useEffect(() => {
    if (aberta) {
      setForma('Pix')
      setData(hojeISO())
      setObs('')
      setCiente(false)
    }
  }, [aberta])
  const hoje = hojeISO()
  return (
    <Folha
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Registrar pagamento"
      descricao="Marca o pagamento como realizado. Nenhum dinheiro é movimentado pelo app."
      rodape={
        <>
          <Botao titulo="Cancelar" variante="secundario" onPress={aoFechar} style={{ flex: 1 }} />
          <Botao titulo="Confirmar pagamento" variante="sucesso" desabilitado={!ciente} carregando={pagar.isPending} onPress={() => pagar.mutate([pagamento.id, { forma_pagamento: forma, data_pagamento: data, observacao: obs }])} style={{ flex: 1.5 }} />
        </>
      }
    >
      <View style={{ alignItems: 'center', gap: 2, paddingVertical: esp.sm }}>
        <T v="pequeno">{pagamento.funcionario_nome}</T>
        <T v="numeroGrande" style={{ fontSize: 32, lineHeight: 38 }}>
          {brl(pagamento.valor_total)}
        </T>
        <T v="legenda">
          {pagamento.obra_nome} · {dataCurta(pagamento.periodo_inicio)} a {dataCurta(pagamento.periodo_fim)}
        </T>
      </View>
      <Campo rotulo="Forma de pagamento">
        <Segmentado valor={forma} aoMudar={setForma} opcoes={FORMAS.map((f) => ({ valor: f, rotulo: f }))} />
      </Campo>
      <Campo rotulo="Data do pagamento">
        <Chips
          valor={data}
          aoMudar={setData}
          opcoes={[
            { valor: hoje, rotulo: 'Hoje' },
            { valor: addDays(hoje, -1), rotulo: 'Ontem' },
            { valor: addDays(hoje, -2), rotulo: dataCurta(addDays(hoje, -2)) },
          ]}
        />
      </Campo>
      <Campo rotulo="Observação" dica="Opcional. Ex.: comprovante enviado por WhatsApp.">
        <Entrada value={obs} onChangeText={setObs} placeholder="Observação" accessibilityLabel="Observação" />
      </Campo>
      <Aviso tom="alerta" icone="alert-triangle" titulo="Esta ação não pode ser desfeita">
        Depois de realizado, o pagamento fica travado. Diferenças entram como ajuste no próximo período.
      </Aviso>
      <Marcador marcado={ciente} aoMudar={setCiente} rotulo="Confirmo que o pagamento foi feito" descricao="e entendo que ele não poderá ser revertido." />
    </Folha>
  )
}

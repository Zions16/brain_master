import { redirect } from 'next/navigation'

// O cálculo de pagamento por obra passou a ser feito no Fechamento de período,
// que reúne todas as obras com a mesma periodicidade. Rota mantida como redirecionamento.
export default function CalcularPagamentoRedirect({ params }: { params: { id: string } }) {
  redirect(`/fechamento?obra=${params.id}`)
}

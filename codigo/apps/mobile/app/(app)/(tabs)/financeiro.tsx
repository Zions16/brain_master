import { MODO_DEMONSTRACAO } from '@/data'
import { FinanceiroApi } from '@/components/domain/FinanceiroApi'
import { Restrito } from '@/components/domain/acesso'
import { PainelFinanceiro } from '@/components/telas/PainelFinanceiro'

export default function Financeiro() {
  return (
    <Restrito area="financeiro">
      {MODO_DEMONSTRACAO ? <PainelFinanceiro /> : <FinanceiroApi />}
    </Restrito>
  )
}

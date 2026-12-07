import { Restrito } from '@/components/domain/acesso'
import { PainelFinanceiro } from '@/components/telas/PainelFinanceiro'

export default function Financeiro() {
  return (
    <Restrito area="financeiro">
      <PainelFinanceiro />
    </Restrito>
  )
}

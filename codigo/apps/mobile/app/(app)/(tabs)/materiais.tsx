import { Restrito } from '@/components/domain/acesso'
import { Materiais } from '@/components/telas/Materiais'

export default function MateriaisAba() {
  return (
    <Restrito area="materiais">
      <Materiais inicio={false} />
    </Restrito>
  )
}

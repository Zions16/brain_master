import { usePerfil } from '@/components/domain/acesso'
import { InicioGestor } from '@/components/telas/InicioGestor'
import { InicioEngenheiro } from '@/components/telas/InicioEngenheiro'
import { InicioFuncionario } from '@/components/telas/InicioFuncionario'
import { PainelFinanceiro } from '@/components/telas/PainelFinanceiro'
import { Materiais } from '@/components/telas/Materiais'

/** Cada perfil tem o seu início. */
export default function Inicio() {
  const perfil = usePerfil()
  if (perfil === 'ENGENHEIRO') return <InicioEngenheiro />
  if (perfil === 'FUNCIONARIO') return <InicioFuncionario />
  if (perfil === 'FINANCEIRO') return <PainelFinanceiro inicio />
  if (perfil === 'COMPRAS') return <Materiais inicio />
  return <InicioGestor />
}

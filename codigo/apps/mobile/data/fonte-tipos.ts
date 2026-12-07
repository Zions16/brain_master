// Forma comum das fontes de dados do app (uma por modo de dados).
import type { ModoDados, RepositorioApp } from '@brain-master/contracts'

export interface FonteDados {
  modo: ModoDados
  repo: RepositorioApp
  /** Executado antes de abrir as telas (ex.: carregar a base da demo). */
  preparar(): Promise<void>
}

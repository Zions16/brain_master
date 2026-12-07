// Forma comum das fontes de dados do web (uma por modo de dados).
import type { ModoDados, RepositorioApp } from '@brain-master/contracts'

export interface FonteDados {
  modo: ModoDados
  repo: RepositorioApp
}

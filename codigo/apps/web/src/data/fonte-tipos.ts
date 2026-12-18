// Forma comum das fontes de dados do web (uma por modo de dados).
import type { ModoDados, RepositorioApp } from '@brain-master/contracts'

export interface FonteDados {
  equipe?: import('@brain-master/api-client').EquipeApi
  folha?: import('@brain-master/api-client').LeituraFolha
  modo: ModoDados
  repo: RepositorioApp
}

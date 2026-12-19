// Forma comum das fontes de dados do web (uma por modo de dados).
import type { ModoDados, RepositorioApp } from '@brain-master/contracts'

export interface FonteDados {
  medicoes?: ReturnType<typeof import('@brain-master/api-client').criarMedicoes>
  obras?: ReturnType<typeof import('@brain-master/api-client').criarObras>
  servicos?: ReturnType<typeof import('@brain-master/api-client').criarServicos>
  equipe?: import('@brain-master/api-client').EquipeApi
  folha?: import('@brain-master/api-client').LeituraFolha
  modo: ModoDados
  repo: RepositorioApp
}

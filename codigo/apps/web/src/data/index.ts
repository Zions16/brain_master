// Ponto único de acesso a dados da interface.
//
// Entrega 1 (atual): somente o repositório de demonstração.
// Entrega 2: criar `api-repository.ts` com as MESMAS assinaturas usando `src/lib/api.ts`
// e trocar a linha abaixo. As páginas e hooks não mudam.
import { demoRepository } from './demo-repository'

export const repo = demoRepository
export const MODO_DEMONSTRACAO = true

export { DemoError } from './demo-repository'
export type { MedicaoView, ObraResumo, Repository } from './demo-repository'

// Ponto único de acesso a dados da interface.
//
// O modo é escolhido no build (NEXT_PUBLIC_DATA_MODE=demo|api):
//   demo — `./fonte`      dados fictícios (@brain-master/demo/fonte)
//   api  — `./fonte.api`  API do Brain Master (@brain-master/api-client)
// O next.config.js substitui `./fonte` por `./fonte.api` no modo api, então os
// dois modos nunca convivem no mesmo bundle. As telas e os hooks não mudam.
import { fonte } from './fonte'

export const repo = fonte.repo
export const MODO_DADOS = fonte.modo
export const MODO_DEMONSTRACAO = fonte.modo === 'demo'

export type { MedicaoView, ObraResumo, Repository, RepositorioApp } from '@brain-master/contracts'

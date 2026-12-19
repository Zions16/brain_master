// Ponto único de acesso a dados do app.
//
// O modo é escolhido no bundle (EXPO_PUBLIC_DATA_MODE=demo|api):
//   demo — `./fonte`      dados fictícios no aparelho (@brain-master/demo/fonte)
//   api  — `./fonte.api`  API do Brain Master (@brain-master/api-client)
// O metro.config.js resolve `./fonte` para `./fonte.api` no modo api, então os
// dois modos nunca convivem no mesmo bundle. As telas e os hooks não mudam.
import { fonte } from './fonte'

export const repo = fonte.repo
export const MODO_DADOS = fonte.modo
export const MODO_DEMONSTRACAO = fonte.modo === 'demo'

/** Prepara a fonte de dados antes de abrir as telas. */
export const prepararDados = () => fonte.preparar()

/** Autenticação real (modo api); null no modo demonstração. */
export const autenticacao = fonte.auth

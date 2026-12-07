// @brain-master/demo — camada de DEMONSTRAÇÃO compartilhada por web e mobile.
//
// Dados fictícios, regras de negócio espelhadas da documentação e o repositório
// em memória. Nada aqui fala com a API, o Supabase ou o Stripe. Na Entrega 2,
// cada app troca `demoRepository` por um repositório da API com as mesmas
// assinaturas; as regras de verdade continuam no backend.
export * from './types'
export * from './rules'
export * from './dates'
export * from './format'
export * from './perfis'
export * from './catalogo'
export { gerarBaseDemo, DEMO_DB_VERSION } from './seed'
export { definirArmazenamentoDemo, CHAVE_DEMO_DB, type ArmazenamentoDemo } from './db'
export { demoRepository, DemoError, definirSessaoDemo, type UsuarioSessaoDemo, type MedicaoView, type ObraResumo, type Repository } from './repository'

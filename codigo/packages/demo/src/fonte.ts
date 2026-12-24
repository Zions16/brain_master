// @brain-master/demo/fonte — a FONTE DE DADOS da demonstração.
//
// Repositório em memória, base fictícia (seed) e armazenamento no aparelho.
// Só é importado pelo arquivo de fonte de dados do modo `demo` de cada app
// (apps/web/src/data/fonte.ts e apps/mobile/data/fonte.ts). No modo `api`,
// nada deste arquivo entra no bundle.
export { demoRepository, DemoError, definirSessaoDemo, type UsuarioSessaoDemo } from './repository'
export { definirArmazenamentoDemo, CHAVE_DEMO_DB, type ArmazenamentoDemo } from './db'
export { gerarBaseDemo, DEMO_DB_VERSION } from './seed'

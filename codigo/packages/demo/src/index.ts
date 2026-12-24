// @brain-master/demo — regras, formatação, datas, rótulos e catálogos usados
// pelas telas de web e mobile.
//
// Este barrel NÃO exporta dados: a base fictícia e o repositório de
// demonstração ficam em `@brain-master/demo/fonte`, importado apenas pela
// fonte de dados do modo `demo`. Assim, o build do modo `api` não carrega
// dados fictícios (ver contracts/src/modo.ts).
export * from './types'
export * from './rules'
export * from './dates'
export * from './format'
export * from './perfis'
export * from './catalogo'
export type { MedicaoView, ObraResumo, Repository, RepositorioApp, DemoControls } from '@brain-master/contracts'
export * from './filtro-periodo'
export * from './visao-producao'
export * from './visao-financeira'

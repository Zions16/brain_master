// Metro com o pacote compartilhado do monorepo (packages/demo).
// O app mobile tem instalação própria (React 19 / RN 0.81), separada do
// workspace npm do web (React 18), por isso o pacote entra via watchFolders.
const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const projectRoot = __dirname
const pacotes = path.resolve(projectRoot, '../../packages')

const config = getDefaultConfig(projectRoot)
config.watchFolders = [...(config.watchFolders ?? []), pacotes]
// Dependências sempre resolvidas no node_modules do próprio app
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')]

module.exports = config

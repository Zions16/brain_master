// Metro com os pacotes compartilhados do monorepo (packages/*).
// O app mobile tem instalação própria (React 19 / RN 0.88), separada do
// workspace npm do web (React 18), por isso os pacotes entram via watchFolders.
const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const projectRoot = __dirname
const pacotes = path.resolve(projectRoot, '../../packages')
const pastaData = path.join(projectRoot, 'data')

// ── Modo de dados (demo | api), decidido no BUNDLE ───────────────────────────
// Mesma regra de @brain-master/contracts (lerModoDados): ausente = demo,
// valor desconhecido = erro.
const modoBruto = (process.env.EXPO_PUBLIC_DATA_MODE ?? '').trim().toLowerCase()
const MODO_DADOS = modoBruto === '' ? 'demo' : modoBruto
if (MODO_DADOS !== 'demo' && MODO_DADOS !== 'api') {
  throw new Error(`EXPO_PUBLIC_DATA_MODE inválido: "${process.env.EXPO_PUBLIC_DATA_MODE}". Use "demo" ou "api".`)
}
if (MODO_DADOS === 'api' && !/^https?:\/\//.test(process.env.EXPO_PUBLIC_API_URL ?? '')) {
  throw new Error('EXPO_PUBLIC_DATA_MODE=api exige EXPO_PUBLIC_API_URL (http:// ou https://).')
}

const config = getDefaultConfig(projectRoot)
config.watchFolders = [...(config.watchFolders ?? []), pacotes]
// Dependências sempre resolvidas no node_modules do próprio app
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')]

if (MODO_DADOS === 'api') {
  // data/index.ts importa './fonte'; no modo api ele recebe './fonte.api'.
  // O Metro inclui no bundle todo require estático, então a troca precisa
  // acontecer na resolução: assim a demonstração não entra no bundle.
  const resolverAnterior = config.resolver.resolveRequest
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    const nome = moduleName === './fonte' && path.dirname(context.originModulePath) === pastaData ? './fonte.api' : moduleName
    return resolverAnterior ? resolverAnterior(context, nome, platform) : context.resolveRequest(context, nome, platform)
  }
}

module.exports = config

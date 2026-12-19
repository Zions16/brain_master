const path = require('path')
const { withSentryConfig } = require('@sentry/nextjs')

// ── Modo de dados (demo | api), decidido no BUILD ────────────────────────────
// Mesma regra de @brain-master/contracts (lerModoDados): ausente = demo,
// valor desconhecido = erro de build.
const modoBruto = (process.env.NEXT_PUBLIC_DATA_MODE ?? '').trim().toLowerCase()
const MODO_DADOS = modoBruto === '' ? 'demo' : modoBruto
if (MODO_DADOS !== 'demo' && MODO_DADOS !== 'api') {
  throw new Error(`NEXT_PUBLIC_DATA_MODE inválido: "${process.env.NEXT_PUBLIC_DATA_MODE}". Use "demo" ou "api".`)
}
// modo api: o navegador fala com o BFF; a URL da API fica só no servidor
const URL_API = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? ''
if (MODO_DADOS === 'api' && !/^https?:\/\//.test(URL_API)) {
  throw new Error('NEXT_PUBLIC_DATA_MODE=api exige API_URL (http:// ou https://) no servidor do web.')
}

const PASTA_DATA = path.join(__dirname, 'src', 'data')

/** @type {import('next').NextConfig} */
const nextConfig = {
  // pacotes do monorepo publicados como TypeScript (fonte)
  transpilePackages: ['@brain-master/demo', '@brain-master/contracts', '@brain-master/api-client'],
  eslint: {
    ignoreDuringBuilds: true,
  },
  env: {
    NEXT_PUBLIC_DATA_MODE: MODO_DADOS,
  },
  webpack(config, { webpack }) {
    if (MODO_DADOS === 'api') {
      // Troca a fonte de dados: `src/data/index.ts` importa './fonte'; no modo
      // api ele passa a receber './fonte.api'. Assim o código e a base fictícia
      // da demonstração não entram no bundle.
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(/^\.\/fonte$/, (recurso) => {
          if (path.resolve(recurso.context) === PASTA_DATA) recurso.request = './fonte.api'
        }),
      )
    }
    return config
  },
}

module.exports = withSentryConfig(nextConfig, {
  silent: true,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  widenClientFileUpload: true,
  disableLogger: true,
})

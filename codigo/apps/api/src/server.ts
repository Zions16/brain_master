import 'dotenv/config'
import { initSentry } from './lib/sentry'

// Sentry deve ser inicializado antes de qualquer outro import
initSentry()

import { buildApp } from './app'
import { ErroConfiguracao } from './lib/config'

const PORT = Number(process.env.PORT ?? 3333)

async function start() {
  let app
  try {
    app = await buildApp()
  } catch (err) {
    if (err instanceof ErroConfiguracao) {
      // Mensagem sem o valor do segredo.
      console.error(`[config] A API não vai iniciar: ${err.message}`)
      process.exit(1)
    }
    throw err
  }

  try {
    await app.listen({ port: PORT, host: '0.0.0.0' })
    console.log(`API rodando em http://localhost:${PORT}`)
  } catch (err) {
    app.log.error(err)
    process.exit(1)
  }
}

start()

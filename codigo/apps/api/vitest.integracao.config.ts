// Testes de INTEGRAÇÃO: API real (Fastify inject) contra o Supabase LOCAL.
// Pré-requisito: `supabase start` na raiz do projeto (ObrasApp/).
// O banco é recriado (migrations + seed de teste) uma vez antes da suíte.
import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/integracao/**/*.test.ts'],
    globalSetup: ['test/integracao/global-setup.ts'],
    setupFiles: ['test/integracao/ambiente.ts'],
    // Um único banco compartilhado: arquivos em sequência
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 180_000,
  },
  resolve: {
    alias: {
      '@brain-master/shared': path.resolve(__dirname, '../../packages/shared'),
      '@brain-master/validators': path.resolve(__dirname, '../../packages/validators/index.ts'),
    },
  },
})

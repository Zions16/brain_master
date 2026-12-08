import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    // unitários (com mocks). Integração: vitest.integracao.config.ts (npm run test:integracao)
    include: ['src/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@brain-master/shared': path.resolve(__dirname, '../../packages/shared'),
      '@brain-master/validators': path.resolve(__dirname, '../../packages/validators/index.ts'),
    },
  },
})

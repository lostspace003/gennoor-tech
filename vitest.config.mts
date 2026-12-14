import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

// Unit and component tests (`npm test`). Tests run in Node; a component test starts with `// @vitest-environment jsdom`.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  esbuild: { jsx: 'automatic' },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
})

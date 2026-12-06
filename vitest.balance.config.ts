import { defineConfig } from 'vitest/config'

/** `npm run balance`: the long printed balance report (src/balance.report.ts), kept out of `npm test`. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.report.ts'],
    testTimeout: 900_000,
  },
})

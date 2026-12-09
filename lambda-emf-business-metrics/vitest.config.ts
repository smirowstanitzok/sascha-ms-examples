// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      // In dev mode Powertools writes via console.log – so the test can read along
      POWERTOOLS_DEV: 'true',
      // Without this line, dev mode switches metrics off
      POWERTOOLS_METRICS_DISABLED: 'false',
    },
  },
});

// vitest.config.mts
import { createRequire } from 'node:module';
import { defineConfig } from 'vitest/config';

const require = createRequire(import.meta.url);

export default defineConfig({
  resolve: {
    // Point all imports to the same graphql copy (otherwise: "from another module or realm")
    alias: [{ find: /^graphql$/, replacement: require.resolve('graphql') }],
  },
});

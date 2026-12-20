// src/check.ts
// Shows whether the runtime supports require(esm) and which flags are set.
export const handler = async () => ({
  node: process.versions.node,
  requireModule: process.features.require_module ?? false,
  execArgv: process.execArgv,
  nodeOptions: process.env.NODE_OPTIONS ?? '',
});

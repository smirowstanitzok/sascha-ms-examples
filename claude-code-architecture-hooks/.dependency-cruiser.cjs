// .dependency-cruiser.cjs
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "domain-stays-pure",
      severity: "error",
      comment:
        "The domain knows no outer layers. Fix: define an interface (port) in src/domain/ports.ts and implement it in the adapter.",
      from: { path: "^src/domain/" },
      to: { path: "^src/(application|adapters)/" },
    },
    {
      name: "domain-without-packages",
      severity: "error",
      comment:
        "The domain uses no npm packages (e.g. no AWS SDK). Fix: move the access into an adapter under src/adapters/.",
      from: { path: "^src/domain/" },
      to: { dependencyTypes: ["npm", "npm-dev", "npm-optional", "npm-peer", "npm-no-pkg", "npm-unknown"] },
    },
    {
      name: "application-without-adapters",
      severity: "error",
      comment:
        "Use cases depend on the domain only. Fix: pass the adapter in as a parameter and use the type from src/domain/ports.ts.",
      from: { path: "^src/application/" },
      to: { path: "^src/adapters/" },
    },
    {
      name: "no-circular",
      severity: "error",
      comment: "Circular dependency. Fix: move the shared part into a module of its own.",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
  },
};

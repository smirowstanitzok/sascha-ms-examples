// .dependency-cruiser.cjs
// Architecture rules for the city library (ports and adapters)
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'domain-stays-pure',
      comment: 'The domain may only import other domain files: no AWS SDK, no node:fs, no ports.',
      severity: 'error',
      from: { path: '^src/domain/' },
      to: { pathNot: '^src/domain/' },
    },
    {
      name: 'application-without-infrastructure',
      comment: 'Use cases only know the domain and the ports. Adapters, wiring and npm packages are off limits.',
      severity: 'error',
      from: { path: '^src/application/' },
      to: {
        pathNot: '^src/(domain|application)/',
      },
    },
    {
      name: 'adapters-stay-apart',
      comment: 'An adapter never imports another adapter. Wiring happens only in src/composition.ts.',
      severity: 'error',
      from: { path: '^src/adapters/([^/]+)/' },
      to: { path: '^src/adapters/', pathNot: '^src/adapters/$1/' },
    },
    {
      name: 'only-composition-wires',
      comment: 'Only the composition root imports concrete driven adapters (DynamoDB, EventBridge, clock).',
      severity: 'error',
      from: { pathNot: '^src/composition\\.ts$' },
      to: { path: '^src/adapters/(dynamodb|eventbridge|clock)/' },
    },
    {
      name: 'no-circular',
      comment: 'Cycles make changes expensive and confuse bundlers.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'not-to-test',
      comment: 'Production code never imports from test/.',
      severity: 'error',
      from: { pathNot: '^test/' },
      to: { path: '^test/' },
    },
    {
      name: 'not-to-dev-dep',
      comment: 'Code in src/ needs its packages in dependencies, not in devDependencies.',
      severity: 'error',
      from: { path: '^src/' },
      to: { dependencyTypes: ['npm-dev'], dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'not-to-unresolvable',
      comment: 'An import that points nowhere is almost always a typo.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'no-orphans',
      comment: 'Files without imports and without users are often dead code.',
      severity: 'warn',
      from: { orphan: true, pathNot: '(^|/)[.][^/]+[.](?:js|cjs|mjs|ts|json)$|[.]d[.]ts$|^test/|^src/adapters/http/' },
      to: {},
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
};

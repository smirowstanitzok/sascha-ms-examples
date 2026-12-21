# npm trusted publishing

Example code for the article **npm Trusted Publishing: Publish Without Tokens**

- English: https://sascha-ms.de/en/npm-trusted-publishing
- German: https://sascha-ms.de/2026/6243-npm-trusted-publishing

A small fictional package (`@radverleih/leihpreis`, rental prices for a bike rental shop) that is published from GitHub Actions via OIDC instead of an `NPM_TOKEN`, plus a script that links all public packages of an npm workspaces monorepo with `npm trust`.

## Files

| Path | Purpose |
| --- | --- |
| `package.json` | package with `repository.url` and `publishConfig` |
| `src/index.ts`, `test/leihpreis.test.ts` | tiny library and tests (`node:test`) |
| `workflow/release.yml` | release workflow – copy it to `.github/workflows/release.yml` in your repository |
| `monorepo/scripts/trust-befehle.ts` | pure function that builds the `npm trust github` arguments |
| `monorepo/scripts/trust-workspaces.ts` | CLI: preview by default, `--apply` runs the commands |
| `monorepo/test/trust-befehle.test.ts` | tests for the pure function |

## Run it

```bash
npm install
npm test
npm run build

cd monorepo
npm install
npm test
TRUST_REPO=radverleih/pakete npm run trust:preview
```

`npm run trust:apply` really creates the trusted publisher links. It needs npm 11.15.0 or later, 2FA on your npm account and packages that already exist in the registry.

## Tested with

- Node.js 22.23 (type stripping, no build step for the scripts)
- TypeScript 5.9
- Workflow: `actions/checkout@v5`, `actions/setup-node@v6`, Node.js 24, npm 11

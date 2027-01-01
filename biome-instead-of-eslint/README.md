# Biome instead of ESLint and Prettier in TypeScript

Example code for the article [Biome instead of ESLint and Prettier in TypeScript](https://sascha-ms.de/en/biome-instead-of-eslint) (German version: [Biome statt ESLint und Prettier: Umstieg in TypeScript](https://sascha-ms.de/2027/7440-biome-statt-eslint)).

The fictional API of a bike rental shop with two AWS Lambda handlers, linted and formatted with Biome instead of ESLint and Prettier. It includes the cleaned-up `biome.json` from the article, a Lefthook pre-commit hook and a GitHub Actions workflow you can copy.

## Files

| File              | Purpose                                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `biome.json`      | Biome configuration: recommended rules, Git integration, ignored build folders, `noFloatingPromises` from the nursery group        |
| `package.json`    | Scripts `check`, `fix`, `format`, `lint`, `typecheck`, `ci` and `prepare` (installs the Git hook)                                  |
| `lefthook.yml`    | Pre-commit hook: runs `biome check --write` on staged files and stages the fixes                                                   |
| `ci/biome.yml`    | GitHub Actions workflow with `biomejs/setup-biome` and `biome ci`; copy it to `.github/workflows/biome.yml` in your own repository |
| `src/rental.ts`   | HTTP API handler after the cleanup                                                                                                 |
| `src/reminder.ts` | Handler that awaits all promises, the fix for `noFloatingPromises`                                                                 |
| `tsconfig.json`   | TypeScript settings for `tsc --noEmit`                                                                                             |

## Run

```bash
npm install          # also installs the Lefthook pre-commit hook via "prepare" (inside a Git repository)
npm run check        # formatter, linter and import sorting
npm run fix          # apply safe fixes
npm run ci           # biome ci + tsc --noEmit, as in the pipeline
```

To see Biome at work, change `===` to `==` in `src/rental.ts` or remove the `await` in `src/reminder.ts` and run `npm run check` again.

Recommended VS Code settings (`.vscode/settings.json`) with the official Biome extension `biomejs.biome`:

```json
{
  "editor.defaultFormatter": "biomejs.biome",
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.biome": "explicit",
    "source.organizeImports.biome": "explicit"
  }
}
```

## Tested with

- Node.js 22.24
- Biome 2.6.12 (`@biomejs/biome`, pinned exactly)
- TypeScript 5.9.3
- Lefthook 2.3.3

# AGENTS.md

## Architecture
- src/domain: business logic without outward dependencies
- src/application: use cases, use src/domain only
- src/adapters: technology (HTTP, database), implements ports from src/domain/ports.ts

## Checks
- npm run arch checks the architecture rules (also runs automatically as a hook)
- run npm run typecheck and npm test before finishing any task
- change rules in .dependency-cruiser.cjs only after asking

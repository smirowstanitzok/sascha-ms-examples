# Hexagonal architecture with AWS Lambda in TypeScript

Example code for the article **Hexagonal architecture with AWS Lambda in TypeScript**:

- English: https://sascha-ms.de/en/hexagonal-architecture-lambda-typescript
- German: https://sascha-ms.de/2026/5805-hexagonale-architektur-lambda

A fictional city library lets members extend a loan (`POST /loans/{loanId}/extend`). The business rules live in a pure domain function, ports are TypeScript interfaces, and adapters connect them to DynamoDB, EventBridge, the system clock and API Gateway (HTTP API).

## Files

| File | Purpose |
| --- | --- |
| `src/domain/loan.ts` | Domain: business rules, no imports from outside |
| `src/application/ports.ts` | Ports (interfaces) the core needs |
| `src/application/extend-loan.ts` | Use case `ExtendLoanUseCase` |
| `src/adapters/dynamodb-loan-repository.ts` | Driven adapter for DynamoDB with a condition expression |
| `src/adapters/eventbridge-loan-events.ts` | Driven adapter for EventBridge |
| `src/adapters/system-clock.ts` | Driven adapter for the real clock (Europe/Berlin) |
| `src/adapters/http/extend-loan-handler.ts` | Driving adapter: Lambda handler for the HTTP API |
| `src/composition.ts` | Wiring (composition root) |
| `test/in-memory-adapters.ts` | In-memory adapters for tests |
| `test/extend-loan.test.ts` | Use case tests without AWS |
| `test/architecture.test.ts` | Guard test: domain and use cases must not import AWS or adapters |
| `serverless.yml` | Serverless Framework v4 deployment |

## Run

```bash
npm install
npm run typecheck
npm test            # 8 tests, no AWS account needed
serverless deploy   # optional, needs AWS credentials and Serverless Framework v4
serverless remove   # clean up afterwards
```

Tested with Node.js 22, TypeScript 7.0, tsx 4.23 and AWS SDK for JavaScript v3.1190.

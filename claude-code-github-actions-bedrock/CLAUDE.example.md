# Review rules for the rental API (fictional bike rental)

## Critical (verdict "block")
- Prices, discounts or deposits are taken from the request instead of being calculated on the server.
- A Lambda function gets IAM permissions with "*" as action or resource.
- Secrets, tokens or customer data end up in code, logs or error messages.
- A handler writes to DynamoDB without a condition although it can be invoked twice.

## Major
- New endpoints without input validation (we use Zod).
- Missing tests for changed business logic in src/domain/.

## Do not comment on
- Formatting and import order (Prettier handles that).
- Naming preferences, as long as names are understandable.

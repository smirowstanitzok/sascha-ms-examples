# Slack channel naming conventions: channel audit

Example code for the article **Slack channel naming conventions for teams**:

- English: https://sascha-ms.de/en/slack-channel-naming-conventions
- German: https://sascha-ms.de/2026/7188-slack-kanaele-strukturieren

The script reads all public channels of a Slack workspace via `conversations.list`
and reports channels that do not follow the naming convention `<prefix>-<topic>[-<detail>]`,
have no purpose set, have names longer than 40 characters or look abandoned.
It only reads; it never renames or archives anything.

## Files

| File | Purpose |
| --- | --- |
| `src/channel-rules.ts` | The rules as a pure function (`checkChannel`) |
| `src/audit.ts` | Loads channels from the Slack Web API and prints the findings |
| `test/channel-rules.test.ts` | Tests with the built-in Node.js test runner |

## Run it

Requirements: Node.js 22 or newer and a Slack bot token with the `channels:read` scope.

```bash
npm install
npm test
npm run typecheck
export SLACK_TOKEN="xoxb-your-bot-token"
npm run audit
```

Adjust `ALLOWED_PREFIXES` in `src/channel-rules.ts` to match your own convention.

## Tested with

- Node.js 22.24
- TypeScript 5.9.3
- tsx 4.23

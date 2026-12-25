// src/review-rfc.ts
import { readFile } from 'node:fs/promises';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { Review, REVIEW_JSON_SCHEMA } from './findings.js';
import { SYSTEM_PROMPT, buildUserPrompt } from './prompt.js';
import { toMarkdown } from './format.js';

const MODEL_ID = process.env.MODEL_ID ?? 'global.anthropic.claude-haiku-5-5';

export async function reviewRfc(rfc: string, client = new BedrockRuntimeClient({})) {
  const res = await client.send(
    new ConverseCommand({
      modelId: MODEL_ID,
      system: [{ text: SYSTEM_PROMPT }],
      messages: [{ role: 'user', content: [{ text: buildUserPrompt(rfc) }] }],
      inferenceConfig: { maxTokens: 4000, temperature: 0.2 },
      outputConfig: {
        textFormat: {
          type: 'json_schema',
          structure: {
            jsonSchema: {
              name: 'rfc_review',
              description: 'Findings of a pre-check for an RFC draft',
              schema: JSON.stringify(REVIEW_JSON_SCHEMA), // Bedrock expects a string
            },
          },
        },
      },
    }),
  );

  if (res.stopReason === 'max_tokens') {
    throw new Error('Response truncated: increase maxTokens');
  }
  const text = res.output?.message?.content?.find((c) => 'text' in c)?.text;
  if (!text) throw new Error(`No text response (stopReason: ${res.stopReason})`);

  // Belt and braces: Bedrock's schema guarantee plus our own check
  return { review: Review.parse(JSON.parse(text)), usage: res.usage };
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: npm run review -- docs/rfcs/0007-rental-status-via-events.md');
    process.exit(1);
  }
  const rfc = await readFile(file, 'utf8');
  const { review, usage } = await reviewRfc(rfc);
  console.log(toMarkdown(rfc, review));
  console.error(`\nTokens: ${usage?.inputTokens} in, ${usage?.outputTokens} out`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}

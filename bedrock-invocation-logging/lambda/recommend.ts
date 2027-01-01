// lambda/recommend.ts
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';

const client = new BedrockRuntimeClient({});

interface RecommendationEvent {
  favouriteBooks: string[];
}

export const handler = async (event: RecommendationEvent) => {
  const response = await client.send(
    new ConverseCommand({
      modelId: process.env.MODEL_ID,
      system: [{ text: 'You are the recommendation helper of a city library. Keep it short.' }],
      messages: [
        {
          role: 'user',
          content: [{ text: `Recommend three books for someone who likes reading ${event.favouriteBooks.join(', ')}.` }],
        },
      ],
      inferenceConfig: { maxTokens: Number(process.env.MAX_TOKENS ?? '800') },
      // Ends up in the invocation log under requestMetadata – no personal data!
      requestMetadata: {
        feature: 'recommendation',
        stage: process.env.STAGE ?? 'dev',
        promptVersion: 'v3',
      },
    }),
  );

  return {
    text: response.output?.message?.content?.[0]?.text ?? '',
    stopReason: response.stopReason,
    outputTokens: response.usage?.outputTokens,
  };
};

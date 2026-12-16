// src/handler.ts
import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand } from '@aws-sdk/lib-dynamodb';
import { bedrockClassifier } from './classify.js';
import { decide, type Deps } from './decide.js';
import { parseMail } from './parse.js';
import type { Booking, ReplyEngineEvent, ReplyEngineResponse } from './types.js';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const deps: Deps = {
  classify: bedrockClassifier(new BedrockRuntimeClient({}), process.env.MODEL_ID ?? ''),
  findBooking: async (bookingRef) => {
    const result = await ddb.send(
      new GetCommand({ TableName: process.env.TABLE_NAME, Key: { bookingRef } }),
    );
    return result.Item as Booking | undefined;
  },
};

export const handler = async (event: ReplyEngineEvent): Promise<ReplyEngineResponse> => {
  const raw = event.Records[0]?.ses.content ?? '';

  let mail;
  try {
    mail = await parseMail(raw);
  } catch (err) {
    console.warn('MIME message not readable, no reply', err);
    return { disposition: 'NO_REPLY' };
  }

  try {
    const response = await decide(mail, deps);
    // Log metadata only, no email content
    console.log(
      JSON.stringify({
        conversationId: mail.conversationId,
        disposition: response.disposition,
        handoff: response.context?.handoff ?? '',
        turn: response.context?.turn,
      }),
    );
    return response;
  } catch (err) {
    // Bedrock or DynamoDB unavailable: better hand over to a person
    console.error('Reply logic failed, handing over to a person', err);
    return {
      disposition: 'REPLY',
      body: { text: 'Thanks for your message. A person from our team will get back to you.' },
      context: { handoff: 'human' },
    };
  }
};

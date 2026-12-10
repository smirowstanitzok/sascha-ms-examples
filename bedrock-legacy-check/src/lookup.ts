// src/lookup.ts
// Resolves a used model ID (foundation model, inference profile or ARN)
// and reads the lifecycle from Amazon Bedrock.
import {
  BedrockClient,
  GetFoundationModelCommand,
  GetInferenceProfileCommand,
} from '@aws-sdk/client-bedrock';
import { foundationModelIdFromArn, type ModelInfo } from './lifecycle.ts';

export interface RawLifecycle {
  status?: string;
  legacyTime?: Date;
  publicExtendedAccessTime?: Date;
  endOfLifeTime?: Date;
}

// Small interface so tests can pass a fake instead of the real client
export interface BedrockApi {
  getLifecycle(foundationModelId: string): Promise<RawLifecycle | undefined>;
  getProfileModelArns(profileId: string): Promise<string[]>;
}

export function createBedrockApi(client = new BedrockClient({})): BedrockApi {
  return {
    async getLifecycle(foundationModelId) {
      const out = await client.send(
        new GetFoundationModelCommand({ modelIdentifier: foundationModelId }),
      );
      return out.modelDetails?.modelLifecycle;
    },
    async getProfileModelArns(profileId) {
      const out = await client.send(
        new GetInferenceProfileCommand({ inferenceProfileIdentifier: profileId }),
      );
      return (out.models ?? []).flatMap((m) => (m.modelArn ? [m.modelArn] : []));
    },
  };
}

async function readLifecycle(api: BedrockApi, usedId: string, fmId: string): Promise<ModelInfo> {
  const lc = await api.getLifecycle(fmId);
  const status = lc?.status === 'ACTIVE' || lc?.status === 'LEGACY' ? lc.status : 'UNKNOWN';
  return {
    usedId,
    foundationModelId: fmId,
    status,
    legacyTime: lc?.legacyTime,
    publicExtendedAccessTime: lc?.publicExtendedAccessTime,
    endOfLifeTime: lc?.endOfLifeTime,
  };
}

export async function lookupModel(api: BedrockApi, usedId: string): Promise<ModelInfo> {
  // 1. ARN of a foundation model, e.g. from provisioned setups
  if (usedId.includes('foundation-model/')) {
    return readLifecycle(api, usedId, foundationModelIdFromArn(usedId));
  }
  // 2. Plain foundation model ID
  try {
    return await readLifecycle(api, usedId, usedId);
  } catch {
    // not a foundation model ID – maybe an inference profile
  }
  // 3. Inference profile (eu.…, global.… or application inference profile ARN)
  try {
    const arns = await api.getProfileModelArns(usedId);
    if (arns.length > 0) {
      return await readLifecycle(api, usedId, foundationModelIdFromArn(arns[0]));
    }
  } catch {
    // unknown as well
  }
  return { usedId, status: 'UNKNOWN' };
}

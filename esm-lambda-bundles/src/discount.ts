// src/discount.ts
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';

export async function loadDiscountPercent(parameterName: string | undefined): Promise<number> {
  // Without a parameter name (e.g. locally) there is no discount
  if (!parameterName) return 0;
  const client = new SSMClient({});
  const result = await client.send(new GetParameterCommand({ Name: parameterName }));
  const value = Number(result.Parameter?.Value);
  if (!Number.isFinite(value) || value < 0 || value > 50) {
    throw new Error(`Invalid discount in ${parameterName}`);
  }
  return value;
}

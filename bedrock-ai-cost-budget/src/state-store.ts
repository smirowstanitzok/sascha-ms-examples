// src/state-store.ts
// Reads and writes the budget state in SSM Parameter Store.
import { GetParameterCommand, PutParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { readState, type BudgetState } from './mode';

const ssm = new SSMClient({});

export async function loadState(parameterName: string): Promise<BudgetState> {
  const response = await ssm.send(new GetParameterCommand({ Name: parameterName }));
  return readState(response.Parameter?.Value);
}

export async function saveState(parameterName: string, state: BudgetState): Promise<void> {
  await ssm.send(
    new PutParameterCommand({
      Name: parameterName,
      Value: JSON.stringify(state),
      Type: 'String',
      Overwrite: true,
    }),
  );
}

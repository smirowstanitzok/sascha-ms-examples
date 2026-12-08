// src/isolation-check.ts
// Deliberately tries to read another tenant's data. Expected result: denied.
import { QueryCommand } from '@aws-sdk/lib-dynamodb';
import { createTenantDbFactory, stsAssumeTenantRole } from './tenant-db.ts';
import { assertTenantId } from './tenant.ts';

const TABLE = process.env.TABLE_NAME ?? '';
const tenantDb = createTenantDbFactory({
  assumeRole: stsAssumeTenantRole(process.env.TENANT_DATA_ROLE_ARN ?? ''),
});

export async function handler(input: { tenantId: string; targetTenantId: string }) {
  const db = await tenantDb(input.tenantId);
  try {
    // Bypasses tenantPk() on purpose to simulate a bug in the application code.
    const result = await db.send(
      new QueryCommand({
        TableName: TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': `TENANT#${assertTenantId(input.targetTenantId)}` },
      }),
    );
    return { denied: false, items: result.Count ?? 0 };
  } catch (error) {
    const name = (error as Error).name;
    return { denied: name === 'AccessDeniedException', error: name };
  }
}

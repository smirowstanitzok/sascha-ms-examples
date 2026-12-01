// scripts/setup-providers.ts
// One-time setup: pool + OAuth provider + API key provider.
// Usage: npx tsx scripts/setup-providers.ts
import {
  CreateCredentialProviderCommand,
  CreateCredentialProviderPoolCommand,
  CredentialBrokerControlClient,
  GetCredentialProviderCommand,
  GetCredentialProviderPoolCommand,
} from "@aws-sdk/client-credentialbroker-control";

const control = new CredentialBrokerControlClient({});

// Secrets you created beforehand in Secrets Manager (see article, step 2).
const MAINTENANCE_SECRET_ARN = requireEnv("MAINTENANCE_SECRET_ARN");
const PARTS_SECRET_ARN = requireEnv("PARTS_SECRET_ARN");
const MAINTENANCE_CLIENT_ID = requireEnv("MAINTENANCE_CLIENT_ID");
const MAINTENANCE_DISCOVERY_URL = requireEnv("MAINTENANCE_DISCOVERY_URL");

async function main(): Promise<void> {
  const pool = await control.send(
    new CreateCredentialProviderPoolCommand({
      name: "bike-rental-pool",
      encryptionConfiguration: { serviceManaged: {} },
    }),
  );
  const poolId = pool.credentialProviderPoolId;
  await waitFor("pool", async () => {
    const res = await control.send(
      new GetCredentialProviderPoolCommand({ credentialProviderPoolIdentifier: poolId }),
    );
    return res.status;
  });

  const maintenance = await control.send(
    new CreateCredentialProviderCommand({
      credentialProviderPoolIdentifier: poolId,
      name: "maintenance-planner",
      providerConfigurationInput: {
        oauthConfiguration: {
          allowedGrantTypes: ["CLIENT_CREDENTIALS"],
          vendorConfigurationInput: {
            customConfiguration: {
              clientAuthenticationConfiguration: {
                clientAuthenticationMethod: "CLIENT_SECRET_BASIC",
                clientId: MAINTENANCE_CLIENT_ID,
                clientSecret: {
                  clientSecretReference: { secretId: MAINTENANCE_SECRET_ARN, jsonKey: "clientSecret" },
                },
              },
              oauthDiscovery: { discoveryUrl: MAINTENANCE_DISCOVERY_URL },
            },
          },
          providerEncryptionConfiguration: { inheritFromPool: {} },
        },
      },
    }),
  );

  const parts = await control.send(
    new CreateCredentialProviderCommand({
      credentialProviderPoolIdentifier: poolId,
      name: "parts-catalog",
      providerConfigurationInput: {
        apiKeyConfiguration: {
          apiKeySecretInput: {
            apiKeySecretReference: { secretId: PARTS_SECRET_ARN, jsonKey: "apiKey" },
          },
        },
      },
    }),
  );

  for (const provider of [maintenance, parts]) {
    await waitFor(provider.name ?? "provider", async () => {
      const res = await control.send(
        new GetCredentialProviderCommand({
          credentialProviderPoolIdentifier: poolId,
          credentialProviderIdentifier: provider.credentialProviderId,
        }),
      );
      return res.status;
    });
  }

  console.log(`MAINTENANCE_PROVIDER_ARN=${maintenance.credentialProviderArn}`);
  console.log(`PARTS_PROVIDER_ARN=${parts.credentialProviderArn}`);
}

// Creation is asynchronous: poll until READY (or FAILED).
async function waitFor(label: string, getStatus: () => Promise<string | undefined>): Promise<void> {
  for (let attempt = 0; attempt < 30; attempt++) {
    const status = await getStatus();
    if (status === "READY") return;
    if (status === "FAILED") throw new Error(`${label} is FAILED`);
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  throw new Error(`${label} did not become READY in time`);
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

await main();

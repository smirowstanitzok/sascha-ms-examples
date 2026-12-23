// scripts/wait-until-ready.ts
// After an express deploy, resources may still be warming up.
// This script polls a URL until it answers with the expected status code.

export interface WaitOptions {
  url: string;
  expectedStatus?: number;
  timeoutMs?: number;
  intervalMs?: number;
  fetchFn?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function waitUntilReady(options: WaitOptions): Promise<number> {
  const {
    url,
    expectedStatus = 200,
    timeoutMs = 300_000,
    intervalMs = 5_000,
    fetchFn = fetch,
    sleep = defaultSleep,
    now = Date.now,
  } = options;

  const start = now();
  let attempts = 0;
  let lastProblem = 'no attempt yet';

  while (now() - start <= timeoutMs) {
    attempts += 1;
    try {
      const response = await fetchFn(url, { method: 'GET' });
      if (response.status === expectedStatus) {
        return attempts;
      }
      lastProblem = `status ${response.status}`;
    } catch (error) {
      lastProblem = error instanceof Error ? error.message : String(error);
    }
    await sleep(intervalMs);
  }

  throw new Error(`${url} not ready after ${attempts} attempts (last: ${lastProblem})`);
}

// Call from the command line: npx tsx scripts/wait-until-ready.ts <url> [timeoutSeconds]
if (process.argv[1]?.endsWith('wait-until-ready.ts')) {
  const [url, timeoutSeconds] = process.argv.slice(2);
  if (!url) {
    console.error('Usage: npx tsx scripts/wait-until-ready.ts <url> [timeoutSeconds]');
    process.exit(2);
  }
  waitUntilReady({ url, timeoutMs: Number(timeoutSeconds ?? 300) * 1000 })
    .then((attempts) => console.log(`${url} is ready (attempts: ${attempts})`))
    .catch((error: Error) => {
      console.error(error.message);
      process.exit(1);
    });
}

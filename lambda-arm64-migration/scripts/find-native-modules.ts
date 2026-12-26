// scripts/find-native-modules.ts
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const root = process.argv[2] ?? 'node_modules';
const findings = new Map<string, string[]>();

async function exists(path: string): Promise<boolean> {
  return stat(path).then(() => true, () => false);
}

// Package name of a path inside node_modules, also for scoped packages
function packageOf(path: string): string {
  const parts = path.split('node_modules/').pop()!.split('/');
  return parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
}

async function walk(dir: string): Promise<void> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full);
      continue;
    }
    const isBinary = entry.name.endsWith('.node');
    const isGyp = entry.name === 'binding.gyp';
    if (isBinary || isGyp) {
      const pkg = packageOf(full);
      const list = findings.get(pkg) ?? [];
      list.push(isBinary ? `binary: ${entry.name}` : 'builds with node-gyp');
      findings.set(pkg, list);
    }
  }
}

if (!(await exists(root))) {
  console.error(`Folder not found: ${root}`);
  process.exit(1);
}

await walk(root);

// Packages that load prebuilt binaries per platform (e.g. @img/sharp-linux-x64)
const pkgJson = JSON.parse(await readFile('package.json', 'utf8').catch(() => '{}'));
const optional = Object.keys(pkgJson.optionalDependencies ?? {});

if (findings.size === 0 && optional.length === 0) {
  console.log('No native modules found. Switching to arm64 should only need a config change.');
} else {
  for (const [pkg, hints] of findings) {
    console.log(`${pkg}: ${[...new Set(hints)].join(', ')}`);
  }
  if (optional.length > 0) {
    console.log(`Check optionalDependencies as well: ${optional.join(', ')}`);
  }
}

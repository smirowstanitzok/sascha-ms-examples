// scripts/ts7-check-tree.ts
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { checkCompilerOptions, parseJsonc, type Finding } from './ts7-check';

interface TsConfig {
  extends?: string | string[];
  compilerOptions?: Record<string, unknown>;
  include?: string[];
  files?: string[];
  references?: { path: string }[];
}

interface Layer {
  file: string;
  config: TsConfig;
}

export interface FindingGroup {
  source: string; // file in which the option has to be changed
  affects: string[]; // projects that inherit the problem
  findings: Finding[];
}

const read = (file: string) => parseJsonc(readFileSync(file, 'utf8')) as TsConfig;

/** Turns a path from "extends" or "references" into a tsconfig file. */
function toConfigFile(from: string, target: string): string | undefined {
  if (!target.startsWith('.')) return undefined; // npm package such as @tsconfig/node24: not followed
  const full = resolve(dirname(from), target);
  if (existsSync(full) && statSync(full).isDirectory()) return join(full, 'tsconfig.json');
  return full.endsWith('.json') ? full : `${full}.json`;
}

/** All configs a file inherits from, base first, the file itself last. */
export function extendsChain(file: string, seen = new Set<string>()): Layer[] {
  if (seen.has(file)) return [];
  seen.add(file);
  const config = read(file);
  const parents = [config.extends ?? []].flat();
  const inherited = parents.flatMap((p) => {
    const parent = toConfigFile(file, p);
    return parent ? extendsChain(parent, seen) : [];
  });
  return [...inherited, { file, config }];
}

function sourceDirsOf(include: string[]): string[] {
  const dirs = include.map((p) => p.split('/')[0]).filter((d) => d && !d.includes('*'));
  return [...new Set(dirs)];
}

/** Follows project references, merges each extends chain and groups findings by the file to fix. */
export function checkTree(rootFile: string, cwd = process.cwd()): FindingGroup[] {
  const groups = new Map<string, FindingGroup>();
  const queue = [resolve(cwd, rootFile)];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const file = queue.shift()!;
    if (visited.has(file) || !existsSync(file)) continue;
    visited.add(file);

    const chain = extendsChain(file);
    const own = chain[chain.length - 1].config;
    for (const ref of own.references ?? []) {
      const target = toConfigFile(file, ref.path);
      if (target) queue.push(target);
    }
    if (own.files?.length === 0 && !own.include) continue; // solution file without its own sources

    const options = Object.assign({}, ...chain.map((l) => l.config.compilerOptions ?? {}));
    const include = [...chain].reverse().find((l) => l.config.include)?.config.include ?? [];
    for (const finding of checkCompilerOptions(options, sourceDirsOf(include))) {
      const name = finding.option.split('[')[0];
      const origin = [...chain].reverse().find((l) => name in (l.config.compilerOptions ?? {}));
      // A missing option belongs in the base config, except rootDir: it differs per project.
      const fallback = name === 'rootDir' ? file : chain[0].file;
      const source = relative(cwd, origin?.file ?? fallback);
      const group = groups.get(source) ?? { source, affects: [], findings: [] };
      const project = relative(cwd, file);
      if (!group.affects.includes(project)) group.affects.push(project);
      if (!group.findings.some((f) => f.option === finding.option)) group.findings.push(finding);
      groups.set(source, group);
    }
  }
  return [...groups.values()];
}

if (process.argv[1]?.endsWith('ts7-check-tree.ts')) {
  const groups = checkTree(process.argv[2] ?? 'tsconfig.json');
  if (groups.length === 0) {
    console.log('No known TypeScript 7 pitfalls in any project.');
  } else {
    for (const g of groups) {
      console.log(`${g.source} (affects ${g.affects.length} project(s))`);
      for (const f of g.findings) console.log(`  - ${f.option}: ${f.problem} → ${f.fix}`);
    }
    process.exitCode = 1;
  }
}

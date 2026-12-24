// src/plan.ts
export interface StackInfo {
  name: string;
  alias?: string;
}

export type Action =
  | { type: "set"; stack: string; alias: string }
  | { type: "skip"; stack: string; alias: string; reason: string }
  | { type: "error"; stack: string; alias: string; reason: string };

// Rules from the CloudFormation docs: letter first, only A-Z, a-z, 0-9 and "-", max. 128 characters
const ALIAS_PATTERN = /^[A-Za-z][A-Za-z0-9-]{0,127}$/;

export function planAliases(
  stacks: StackInfo[],
  wanted: Record<string, string>,
): Action[] {
  const byName = new Map(stacks.map((s) => [s.name, s]));
  const stackNames = new Set(stacks.map((s) => s.name));
  const aliasOwners = new Map(
    stacks.filter((s) => s.alias).map((s) => [s.alias as string, s.name]),
  );
  const seen = new Map<string, string>();

  return Object.entries(wanted).map(([stack, alias]): Action => {
    const current = byName.get(stack);
    if (!current) {
      return { type: "error", stack, alias, reason: "Stack not found" };
    }
    if (!ALIAS_PATTERN.test(alias)) {
      return { type: "error", stack, alias, reason: "Invalid alias name" };
    }
    if (stackNames.has(alias)) {
      return { type: "error", stack, alias, reason: "Name already belongs to a stack" };
    }
    const owner = aliasOwners.get(alias);
    if (owner && owner !== stack) {
      return { type: "error", stack, alias, reason: `Alias already belongs to ${owner}` };
    }
    const firstUse = seen.get(alias);
    if (firstUse) {
      return { type: "error", stack, alias, reason: `Alias planned twice (also for ${firstUse})` };
    }
    seen.set(alias, stack);
    if (current.alias === alias) {
      return { type: "skip", stack, alias, reason: "Alias is already set" };
    }
    if (current.alias) {
      return {
        type: "error",
        stack,
        alias,
        reason: `Stack already has the alias ${current.alias} (remove it first)`,
      };
    }
    return { type: "set", stack, alias };
  });
}

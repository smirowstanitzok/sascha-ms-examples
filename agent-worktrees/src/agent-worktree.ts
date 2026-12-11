// src/agent-worktree.ts
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import {
  isValidName, nextFreePort, parseIncludeFile, parsePorcelain, readPort,
} from "./worktree-lib.ts";

const git = (args: string[], cwd = process.cwd()): string =>
  execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

const repoRoot = git(["rev-parse", "--show-toplevel"]);
// Worktrees live next to the repository, e.g. ../bike-rental-api-agents/<name>
const agentsDir = resolve(repoRoot, "..", `${basename(repoRoot)}-agents`);

function worktrees() {
  return parsePorcelain(git(["worktree", "list", "--porcelain"], repoRoot));
}

function usedPorts(): number[] {
  return worktrees()
    .map((wt) => join(wt.path, ".env.worktree"))
    .filter((file) => existsSync(file))
    .map((file) => readPort(readFileSync(file, "utf8")))
    .filter((port): port is number => port !== null);
}

function copyIncludedFiles(target: string): string[] {
  const includeFile = join(repoRoot, ".worktreeinclude");
  if (!existsSync(includeFile)) return [];
  const copied: string[] = [];
  for (const file of parseIncludeFile(readFileSync(includeFile, "utf8"))) {
    const source = join(repoRoot, file);
    if (!existsSync(source)) continue;
    // Copy only files Git ignores. The worktree already has tracked files.
    try {
      git(["check-ignore", "-q", file], repoRoot);
    } catch {
      continue;
    }
    mkdirSync(dirname(join(target, file)), { recursive: true });
    copyFileSync(source, join(target, file));
    copied.push(file);
  }
  return copied;
}

function create(name: string, base: string, install: boolean) {
  if (!isValidName(name)) throw new Error(`Invalid name: ${name}`);
  const target = join(agentsDir, name);
  if (existsSync(target)) throw new Error(`Worktree already exists: ${target}`);
  mkdirSync(agentsDir, { recursive: true });
  const port = nextFreePort(usedPorts());
  git(["worktree", "add", "-b", `agent/${name}`, target, base], repoRoot);
  const copied = copyIncludedFiles(target);
  writeFileSync(join(target, ".env.worktree"), `PORT=${port}\nWORKTREE_NAME=${name}\n`);
  if (install && existsSync(join(target, "package-lock.json"))) {
    execFileSync("npm", ["ci"], { cwd: target, stdio: "inherit" });
  }
  console.log(`Worktree ready: ${target}`);
  console.log(`Branch: agent/${name} · port: ${port} · copied: ${copied.join(", ") || "nothing"}`);
}

function list() {
  for (const wt of worktrees()) {
    const env = join(wt.path, ".env.worktree");
    const port = existsSync(env) ? readPort(readFileSync(env, "utf8")) : null;
    const status = git(["status", "--porcelain"], wt.path) ? "changed" : "clean";
    console.log(`${wt.branch ?? "(detached)"}\t${port ?? "-"}\t${status}\t${wt.path}`);
  }
}

function remove(name: string, force: boolean) {
  if (!isValidName(name)) throw new Error(`Invalid name: ${name}`);
  const target = join(agentsDir, name);
  const dirty = git(["status", "--porcelain"], target);
  if (dirty && !force) {
    throw new Error(`Uncommitted changes in ${target}. Save them first or use --force.`);
  }
  git(["worktree", "remove", ...(force ? ["--force"] : []), target], repoRoot);
  // -d deletes the branch only if it is merged. Unmerged work is kept.
  try {
    git(["branch", "-d", `agent/${name}`], repoRoot);
    console.log(`Removed worktree and branch agent/${name}.`);
  } catch {
    console.log(`Removed worktree. Branch agent/${name} is not merged and was kept.`);
  }
}

const [command, name, ...flags] = process.argv.slice(2);
const baseFlag = flags.find((flag) => flag.startsWith("--base="));
try {
  if (command === "create" && name) {
    create(name, baseFlag ? baseFlag.slice(7) : "HEAD", !flags.includes("--no-install"));
  } else if (command === "list") {
    list();
  } else if (command === "remove" && name) {
    remove(name, flags.includes("--force"));
  } else {
    console.log("Usage: create <name> [--base=main] [--no-install] | list | remove <name> [--force]");
    process.exitCode = 1;
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}

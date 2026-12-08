// src/asl-runner.ts
// Small local runner for JSONata state machines: Pass, Choice, Task (mocked), Succeed, Fail.
// It is a test helper, not an emulator. Retry, Wait, Map and Parallel are out of scope.
import { createHash, randomUUID } from 'node:crypto';
import jsonata from 'jsonata';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type State = Record<string, any>;
export type Mock = { result: Json } | { error: string; cause?: string };

export class QueryEvaluationError extends Error {
  readonly code = 'States.QueryEvaluationError';
}

// Step Functions adds these functions to JSONata; locally we register them ourselves
const sfnFunctions: Record<string, (...args: any[]) => unknown> = {
  partition: (arr: unknown[], size: number) => {
    const chunks: unknown[][] = [];
    for (let i = 0; i < arr.length; i += Math.floor(size)) chunks.push(arr.slice(i, i + Math.floor(size)));
    return chunks;
  },
  hash: (text: string, algorithm: string) =>
    createHash(algorithm.toLowerCase().replace('-', '')).update(text).digest('hex'),
  range: (start: number, end: number, step: number) => {
    const values: number[] = [];
    for (let v = start; step > 0 ? v <= end : v >= end; v += step) values.push(v);
    return values;
  },
  uuid: () => randomUUID(),
  parse: (text: string) => JSON.parse(text),
};

async function evaluate(expr: string, bindings: Record<string, unknown>, where: string): Promise<Json> {
  try {
    const compiled = jsonata(expr);
    for (const [name, fn] of Object.entries(sfnFunctions)) compiled.registerFunction(name, fn);
    const value = await compiled.evaluate({}, bindings);
    // JSON has no "undefined": Step Functions fails the state in this case
    if (value === undefined) throw new Error('expression returned no value');
    return value as Json;
  } catch (err) {
    throw new QueryEvaluationError(`${where}: ${(err as Error).message}`);
  }
}

// Walks through any JSON value and evaluates every string wrapped in {% %}
async function resolve(value: unknown, bindings: Record<string, unknown>, where: string): Promise<Json> {
  if (typeof value === 'string' && value.startsWith('{%') && value.endsWith('%}')) {
    return evaluate(value.slice(2, -2), bindings, where);
  }
  if (Array.isArray(value)) {
    return Promise.all(value.map((v, i) => resolve(v, bindings, `${where}[${i}]`)));
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, Json> = {};
    for (const [k, v] of Object.entries(value)) out[k] = await resolve(v, bindings, `${where}.${k}`);
    return out;
  }
  return value as Json;
}

export interface RunOptions {
  mocks?: Record<string, Mock>;
  substitutions?: Record<string, string>;
}

export interface RunResult {
  status: 'SUCCEEDED' | 'FAILED';
  output?: Json;
  error?: string;
  path: string[];
  variables: Record<string, Json>;
  taskArguments: Record<string, Json>;
}

export async function runStateMachine(definition: State, input: Json, opts: RunOptions = {}): Promise<RunResult> {
  if (definition.QueryLanguage !== 'JSONata') throw new Error('This runner only supports JSONata');
  // Replace ${Name} like DefinitionSubstitutions does during deployment
  const asl: State = JSON.parse(
    JSON.stringify(definition).replace(/\$\{(\w+)\}/g, (_, k: string) => opts.substitutions?.[k] ?? `\${${k}}`),
  );
  const variables: Record<string, Json> = {};
  const path: string[] = [];
  const taskArguments: Record<string, Json> = {};
  const startTime = new Date().toISOString();
  let name: string = asl.StartAt;
  let stateInput: Json = input;

  while (true) {
    const state: State = asl.States[name];
    path.push(name);
    const states: Record<string, unknown> = {
      input: stateInput,
      context: {
        Execution: { Input: input, StartTime: startTime },
        State: { Name: name, EnteredTime: new Date().toISOString(), RetryCount: 0 },
      },
    };
    const bind = (extra: Record<string, unknown> = {}) => ({ ...variables, states: { ...states, ...extra } });

    try {
      switch (state.Type) {
        case 'Choice': {
          let next: string | undefined;
          for (const rule of state.Choices) {
            const ok = await resolve(rule.Condition, bind(), `${name}.Condition`);
            if (typeof ok !== 'boolean') throw new QueryEvaluationError(`${name}.Condition: not a boolean`);
            if (ok) { next = rule.Next; break; }
          }
          name = next ?? state.Default;
          if (!name) return { status: 'FAILED', error: 'States.NoChoiceMatched', path, variables, taskArguments };
          continue;
        }
        case 'Fail':
          return { status: 'FAILED', error: state.Error, path, variables, taskArguments };
        case 'Succeed':
        case 'Pass':
        case 'Task': {
          let result: Json = stateInput;
          if (state.Type === 'Task') {
            // Keep the evaluated Arguments so tests can check what would be sent to AWS
            taskArguments[name] = await resolve(state.Arguments ?? {}, bind(), `${name}.Arguments`);
            const mock = opts.mocks?.[name];
            if (!mock) throw new Error(`No mock for task ${name}`);
            if ('error' in mock) {
              const caught = await handleError(state, name, { Error: mock.error, Cause: mock.cause ?? '' });
              if (caught) continue;
              return { status: 'FAILED', error: mock.error, path, variables, taskArguments };
            }
            result = mock.result;
          }
          const extra = state.Type === 'Task' ? { result } : {};
          // Assign and Output see the same old variables (they run "in parallel")
          const assigned = state.Assign ? await resolve(state.Assign, bind(extra), `${name}.Assign`) : {};
          const output = 'Output' in state ? await resolve(state.Output, bind(extra), `${name}.Output`) : result;
          Object.assign(variables, assigned);
          if (state.Type === 'Succeed' || state.End) return { status: 'SUCCEEDED', output, path, variables, taskArguments };
          stateInput = output;
          name = state.Next;
          continue;
        }
        default:
          throw new Error(`State type ${state.Type} is not supported by this runner`);
      }
    } catch (err) {
      if (!(err instanceof QueryEvaluationError)) throw err;
      const caught = await handleError(state, name, { Error: err.code, Cause: err.message });
      if (caught) continue;
      return { status: 'FAILED', error: `${err.code} (${err.message})`, path, variables, taskArguments };
    }
  }

  // Looks for a matching Catch, sets the next state and its input
  async function handleError(state: State, current: string, errorOutput: { Error: string; Cause: string }) {
    const catcher = (state.Catch ?? []).find(
      (c: State) => c.ErrorEquals.includes(errorOutput.Error) || c.ErrorEquals.includes('States.ALL'),
    );
    if (!catcher) return false;
    const bindings = { ...variables, states: { input: stateInput, errorOutput } };
    const assigned = catcher.Assign ? await resolve(catcher.Assign, bindings, `${current}.Catch.Assign`) : {};
    stateInput = 'Output' in catcher ? await resolve(catcher.Output, bindings, `${current}.Catch.Output`) : errorOutput;
    Object.assign(variables, assigned);
    name = catcher.Next;
    return true;
  }
}

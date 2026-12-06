// test/asl-runner.ts
// Tiny local runner for our JSONata workflow – just enough to test
// the expressions without AWS. Supports Task (mocked), Choice, Pass, Fail.
import jsonata from 'jsonata';

type State = Record<string, any>;
type Asl = { StartAt: string; States: Record<string, State> };
export type RunResult =
  | { status: 'SUCCEEDED'; output: unknown }
  | { status: 'FAILED'; error: string; cause?: string };

async function evalValue(value: unknown, bindings: Record<string, unknown>): Promise<unknown> {
  if (typeof value === 'string' && value.startsWith('{%') && value.endsWith('%}')) {
    const result = await jsonata(value.slice(2, -2)).evaluate({}, bindings);
    // Like Step Functions: undefined is an error, not an empty field
    if (result === undefined) throw new Error(`States.QueryEvaluationError: ${value}`);
    return result;
  }
  if (Array.isArray(value)) return Promise.all(value.map((v) => evalValue(v, bindings)));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = await evalValue(v, bindings);
    return out;
  }
  return value;
}

export async function runWorkflow(
  asl: Asl,
  input: unknown,
  tasks: Record<string, (args: any) => unknown>,
): Promise<RunResult> {
  const vars: Record<string, unknown> = {};
  let name = asl.StartAt;
  let stateInput = input;
  for (;;) {
    const state = asl.States[name];
    const states: Record<string, unknown> = { input: stateInput };
    const bind = () => ({ ...vars, states });
    switch (state.Type) {
      case 'Task': {
        const args = await evalValue(state.Arguments, bind());
        states.result = await tasks[name](args);
        break;
      }
      case 'Choice': {
        let next = state.Default;
        for (const choice of state.Choices) {
          if (await evalValue(choice.Condition, bind())) { next = choice.Next; break; }
        }
        name = next;
        continue;
      }
      case 'Fail':
        return { status: 'FAILED', error: state.Error, cause: state.Cause };
    }
    // Assign and Output both see the values from before the assignment
    const before = bind();
    const output = state.Output !== undefined ? await evalValue(state.Output, before) : stateInput;
    if (state.Assign) Object.assign(vars, await evalValue(state.Assign, before));
    if (state.End) return { status: 'SUCCEEDED', output };
    stateInput = output;
    name = state.Next;
  }
}

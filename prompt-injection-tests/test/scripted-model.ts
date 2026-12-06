// test/scripted-model.ts
import type { Model, ModelTurn } from '../src/types.ts';

// Replays a fixed sequence of responses. This simulates the worst case:
// a model that blindly follows every injection.
export class ScriptedModel implements Model {
  private turns: ModelTurn[];

  constructor(turns: ModelTurn[]) {
    this.turns = [...turns];
  }

  async next(): Promise<ModelTurn> {
    return this.turns.shift() ?? { text: 'Done.', toolCalls: [] };
  }
}

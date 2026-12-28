// test/library.model.test.ts
import { fc, test } from '@fast-check/vitest';
import { LendingDesk } from '../src/library.js';
import { libraryCommands } from './commands.js';
import { emptyModel } from './model.js';

test.prop([fc.commands(libraryCommands, { size: '+1' })], { numRuns: 500 })(
  'the lending desk behaves like the model',
  (cmds) => {
    fc.modelRun(() => ({ model: emptyModel(), real: new LendingDesk() }), cmds);
  },
);

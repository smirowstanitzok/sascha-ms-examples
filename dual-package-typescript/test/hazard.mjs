// test/hazard.mjs
import { createRequire } from 'node:module';
import { IsbnError as EsmIsbnError, toIsbn13 } from '@buchladen/isbn-kit';

const require = createRequire(import.meta.url);
const { IsbnError: CjsIsbnError } = require('@buchladen/isbn-kit');

try {
  toIsbn13('123');
} catch (err) {
  console.log('instanceof ESM class:', err instanceof EsmIsbnError);
  console.log('instanceof CJS class:', err instanceof CjsIsbnError);
  console.log('same class?', EsmIsbnError === CjsIsbnError);
}

// test/smoke.cjs
const { isValidIsbn13, toIsbn13, IsbnError } = require('@buchladen/isbn-kit');
const assert = require('node:assert/strict');

const converted = toIsbn13('3-16-148410-X');
assert.equal(converted, '9783161484100');
const valid = isValidIsbn13('978-3-16-148410-0');
assert.equal(valid, true);
assert.throws(() => toIsbn13('123'), IsbnError);
console.log('CJS ok');

// test/smoke.cjs
const { toIsbn13, IsbnError } = require('@buchladen/isbn-kit');
const { isIsbnError } = require('@buchladen/isbn-kit/errors');
const { messages } = require('@buchladen/isbn-kit/locales/en');

console.log('CJS  toIsbn13:', toIsbn13('0-306-40615-2'));
try {
  toIsbn13('ISBN?');
} catch (err) {
  console.log('CJS  same class:', err instanceof IsbnError && isIsbnError(err));
  console.log('CJS  message:', messages[err.code]);
}

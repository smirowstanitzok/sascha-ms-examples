// test/smoke.mjs
import { toIsbn13, IsbnError } from '@buchladen/isbn-kit';
import { isIsbnError } from '@buchladen/isbn-kit/errors';
import { fakeIsbn13 } from '@buchladen/isbn-kit/testing';
import { messages } from '@buchladen/isbn-kit/locales/en';

console.log('ESM  toIsbn13:', toIsbn13('3-16-148410-X'));
console.log('ESM  fakeIsbn13(42):', fakeIsbn13(42));
try {
  toIsbn13('3-16-148410-1');
} catch (err) {
  console.log('ESM  same class:', err instanceof IsbnError && isIsbnError(err));
  console.log('ESM  message:', messages[err.code]);
}
try {
  await import('@buchladen/isbn-kit/internal/checksum');
} catch (err) {
  console.log('ESM  internal blocked:', err.code);
}

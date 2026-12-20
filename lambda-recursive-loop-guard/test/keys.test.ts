// test/keys.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeS3Key, isCoverUpload, toMetaKey } from '../src/keys.ts';

test('covers in uploads/ are processed', () => {
  assert.equal(isCoverUpload('uploads/9783000000001.jpg'), true);
  assert.equal(isCoverUpload('uploads/archive/cover.PNG'), true);
});

test('own output does not trigger a job', () => {
  assert.equal(isCoverUpload('meta/9783000000001.jpg.json'), false);
  assert.equal(isCoverUpload('uploads/9783000000001.jpg.json'), false);
});

test('metadata goes to meta/', () => {
  assert.equal(toMetaKey('uploads/9783000000001.jpg'), 'meta/9783000000001.jpg.json');
});

test('toMetaKey rejects other keys', () => {
  assert.throws(() => toMetaKey('meta/x.jpg.json'), /Not a cover upload/);
});

test('S3 keys from the event are decoded', () => {
  assert.equal(decodeS3Key('uploads/my+cover%C3%A9.jpg'), 'uploads/my coveré.jpg');
});

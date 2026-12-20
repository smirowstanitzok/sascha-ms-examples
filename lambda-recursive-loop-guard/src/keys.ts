// src/keys.ts
// Input and output live in separate prefixes.
export const UPLOAD_PREFIX = 'uploads/';
export const META_PREFIX = 'meta/';

// Only images in uploads/ are real jobs for the function.
export function isCoverUpload(key: string): boolean {
  return key.startsWith(UPLOAD_PREFIX) && /\.(jpe?g|png|webp)$/i.test(key);
}

// uploads/9783000000001.jpg -> meta/9783000000001.jpg.json
export function toMetaKey(key: string): string {
  if (!isCoverUpload(key)) {
    throw new Error(`Not a cover upload: ${key}`);
  }
  return META_PREFIX + key.slice(UPLOAD_PREFIX.length) + '.json';
}

// S3 URL-encodes keys in events (spaces arrive as +).
export function decodeS3Key(raw: string): string {
  return decodeURIComponent(raw.replace(/\+/g, ' '));
}

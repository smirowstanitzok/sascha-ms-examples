// src/chunk.ts
import { createHash } from 'node:crypto';

export interface Chunk {
  id: string;      // file + running number, e.g. "lambda.md#2"
  file: string;
  title: string;   // first H1 of the file or the file name
  heading: string; // heading of the section
  text: string;
  hash: string;    // checksum so unchanged sections are not re-embedded
}

const MAX_CHARS = 1500; // roughly 400 tokens, fits comfortably into the 2K context window

// Splits a Markdown file into sections at H2/H3 headings
export function chunkMarkdown(file: string, markdown: string): Chunk[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const h1 = lines.find((l) => l.startsWith('# '));
  const title = h1 ? h1.slice(2).trim() : file.replace(/\.md$/, '');

  const sections: { heading: string; body: string[] }[] = [{ heading: title, body: [] }];
  let inCode = false;
  for (const line of lines) {
    if (line.trim().startsWith('```')) inCode = !inCode;
    const m = !inCode && /^(##|###)\s+(.*)$/.exec(line);
    if (m) {
      sections.push({ heading: m[2].trim(), body: [] });
    } else if (!line.startsWith('# ')) {
      sections[sections.length - 1].body.push(line);
    }
  }

  const chunks: Chunk[] = [];
  for (const s of sections) {
    for (const part of splitLong(s.body.join('\n').trim(), MAX_CHARS)) {
      if (part.length < 20) continue; // skip empty or tiny sections
      const n = chunks.length;
      chunks.push({
        id: `${file}#${n}`,
        file,
        title,
        heading: s.heading,
        text: part,
        hash: createHash('sha256').update(`${s.heading}\n${part}`).digest('hex').slice(0, 16),
      });
    }
  }
  return chunks;
}

// Splits sections that are too long at paragraph boundaries
export function splitLong(text: string, max: number): string[] {
  if (text.length <= max) return [text];
  const parts: string[] = [];
  let current = '';
  for (const para of text.split(/\n{2,}/)) {
    if (current && current.length + para.length + 2 > max) {
      parts.push(current);
      current = '';
    }
    current = current ? `${current}\n\n${para}` : para;
    while (current.length > max) {
      parts.push(current.slice(0, max));
      current = current.slice(max);
    }
  }
  if (current) parts.push(current);
  return parts;
}

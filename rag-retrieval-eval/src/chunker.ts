// src/chunker.ts
import type { Chunk, SourceDoc } from "./types.js";

/**
 * Simple chunker: splits Markdown at H2 sections, packs sentences up to maxChars
 * into one chunk and prefixes every chunk with its heading path.
 */
export function chunkDoc(doc: SourceDoc, maxChars: number): Chunk[] {
  const chunks: Chunk[] = [];
  const sections = doc.markdown.split(/^## /m).slice(1);

  for (const section of sections) {
    const [heading = "", ...body] = section.split("\n");
    const prefix = `${doc.title} > ${heading.trim()}: `;
    const sentences = body.join(" ").split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0);

    let current = "";
    for (const sentence of sentences) {
      if (current.length > 0 && prefix.length + current.length + sentence.length > maxChars) {
        chunks.push({ id: `${doc.id}#${chunks.length}`, docId: doc.id, text: prefix + current.trim() });
        current = "";
      }
      current += sentence + " ";
    }
    if (current.trim().length > 0) {
      chunks.push({ id: `${doc.id}#${chunks.length}`, docId: doc.id, text: prefix + current.trim() });
    }
  }
  return mergeSmallDocs(chunks, maxChars);
}

/** With large chunks, neighbouring sections of the same document may grow together. */
function mergeSmallDocs(chunks: Chunk[], maxChars: number): Chunk[] {
  const merged: Chunk[] = [];
  for (const chunk of chunks) {
    const last = merged.at(-1);
    if (last && last.docId === chunk.docId && last.text.length + chunk.text.length + 1 <= maxChars) {
      last.text += "\n" + chunk.text;
    } else {
      merged.push({ ...chunk, id: `${chunk.docId}#${merged.filter((c) => c.docId === chunk.docId).length}` });
    }
  }
  return merged;
}

export function chunkCorpus(docs: SourceDoc[], maxChars: number): Chunk[] {
  return docs.flatMap((doc) => chunkDoc(doc, maxChars));
}

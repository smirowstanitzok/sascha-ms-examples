// src/chunker.ts
// Splits Markdown into chunks for RAG: headings are kept as context,
// code blocks and tables are never cut in the middle.
import { createHash } from "node:crypto";

export interface ChunkOptions {
  source: string; // e.g. the S3 key, ends up in metadata and ID
  maxTokens?: number; // upper limit per chunk (estimated)
  overlapTokens?: number; // overlap between chunks in the same section
  minTokens?: number; // smaller leftover chunks are merged
  charsPerToken?: number; // rough estimate, German text is closer to 3.5
}

export interface Chunk {
  id: string; // stable as long as source, path and text stay the same
  source: string;
  index: number;
  headingPath: string[];
  body: string; // plain section text
  embedText: string; // text for the embedding: heading path + text
  tokens: number;
}

type Block =
  | { kind: "heading"; level: number; text: string }
  | { kind: "text"; text: string }
  | { kind: "atomic"; text: string; header?: string }; // code or table

const DEFAULTS = { maxTokens: 400, overlapTokens: 60, minTokens: 60, charsPerToken: 4 };

export function estimateTokens(text: string, charsPerToken = 4): number {
  return Math.ceil(text.length / charsPerToken);
}

// Step 1: split Markdown into blocks.
export function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    const text = para.join("\n").trim();
    if (text) blocks.push({ kind: "text", text });
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: "heading", level: heading[1]!.length, text: heading[2]! });
      continue;
    }
    if (line.startsWith("```")) {
      flush();
      const code = [line];
      while (++i < lines.length) {
        code.push(lines[i] ?? "");
        if ((lines[i] ?? "").startsWith("```")) break;
      }
      blocks.push({ kind: "atomic", text: code.join("\n") });
      continue;
    }
    if (line.trimStart().startsWith("|")) {
      flush();
      const rows = [line];
      while (i + 1 < lines.length && (lines[i + 1] ?? "").trimStart().startsWith("|")) {
        rows.push(lines[++i] ?? "");
      }
      // Header row + separator are repeated when a table is split.
      const header = rows.length > 2 ? rows.slice(0, 2).join("\n") : undefined;
      blocks.push({ kind: "atomic", text: rows.join("\n"), header });
      continue;
    }
    if (line.trim() === "") {
      flush();
      continue;
    }
    para.push(line);
  }
  flush();
  return blocks;
}

// Split long prose at sentences first, at words if necessary.
export function splitText(text: string, maxTokens: number, cpt: number): string[] {
  if (estimateTokens(text, cpt) <= maxTokens) return [text];
  const sentences = text.match(/[^.!?]+(?:[.!?]+|$)/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
  const parts: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    const candidate = current ? `${current} ${sentence}` : sentence;
    if (current && estimateTokens(candidate, cpt) > maxTokens) {
      parts.push(current);
      current = sentence;
    } else {
      current = candidate;
    }
  }
  if (current) parts.push(current);
  // A single sentence can still be too long: then split at word level.
  return parts.flatMap((p) => splitWords(p, maxTokens, cpt));
}

function splitWords(text: string, maxTokens: number, cpt: number): string[] {
  if (estimateTokens(text, cpt) <= maxTokens) return [text];
  const out: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/)) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && estimateTokens(candidate, cpt) > maxTokens) {
      out.push(current);
      current = word;
    } else current = candidate;
  }
  if (current) out.push(current);
  return out;
}

// Split code and tables line by line, repeat the table header or code fence.
function splitAtomic(block: { text: string; header?: string }, maxTokens: number, cpt: number): string[] {
  if (estimateTokens(block.text, cpt) <= maxTokens) return [block.text];
  const lines = block.text.split("\n");
  const isCode = lines[0]?.startsWith("```") ?? false;
  const open = isCode ? lines[0]! : (block.header ?? "");
  const body = isCode ? lines.slice(1, -1) : lines.slice(block.header ? 2 : 0);
  const close = isCode ? "```" : "";
  const parts: string[] = [];
  let current: string[] = [];
  const wrap = (rows: string[]) => [open, ...rows, close].filter((x) => x !== "").join("\n");
  for (const row of body) {
    if (current.length && estimateTokens(wrap([...current, row]), cpt) > maxTokens) {
      parts.push(wrap(current));
      current = [];
    }
    current.push(row);
  }
  if (current.length) parts.push(wrap(current));
  return parts;
}

// Last sentences of a chunk become the overlap for the next one.
function tailOverlap(text: string, overlapTokens: number, cpt: number): string {
  if (overlapTokens <= 0) return "";
  const sentences = text.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [];
  const picked: string[] = [];
  for (let i = sentences.length - 1; i >= 0; i--) {
    const next = [sentences[i]!, ...picked].join(" ");
    if (estimateTokens(next, cpt) > overlapTokens) break;
    picked.unshift(sentences[i]!);
  }
  return picked.join(" ");
}

export function chunkMarkdown(markdown: string, options: ChunkOptions): Chunk[] {
  const o = { ...DEFAULTS, ...options };
  if (o.overlapTokens > o.maxTokens / 2) {
    throw new Error("overlapTokens must be at most maxTokens / 2");
  }
  const cpt = o.charsPerToken;
  const sections: { path: string[]; blocks: Exclude<Block, { kind: "heading" }>[] }[] = [];
  const path: string[] = [];
  let current = { path: [] as string[], blocks: [] as Exclude<Block, { kind: "heading" }>[] };
  sections.push(current);

  // Step 2: assign blocks to sections (heading paths).
  for (const block of parseBlocks(markdown)) {
    if (block.kind === "heading") {
      path.splice(block.level - 1);
      while (path.length < block.level - 1) path.push("");
      path.push(block.text);
      current = { path: path.filter(Boolean), blocks: [] };
      sections.push(current);
    } else {
      current.blocks.push(block);
    }
  }

  // Step 3: bundle per section, never across section boundaries.
  // The heading path is prepended later, so it counts against the limit.
  const chunks: Chunk[] = [];
  for (const section of sections) {
    const prefix = section.path.length ? `${section.path.join(" > ")}\n\n` : "";
    const limit = o.maxTokens - estimateTokens(prefix, cpt);
    const parts = section.blocks.flatMap((b) =>
      b.kind === "text"
        ? splitText(b.text, limit, cpt).map((text) => ({ text, prose: true }))
        : splitAtomic(b, limit, cpt).map((text) => ({ text, prose: false })),
    );
    const bodies: string[] = [];
    let buffer = "";
    for (const part of parts) {
      const candidate = buffer ? `${buffer}\n\n${part.text}` : part.text;
      if (buffer && estimateTokens(candidate, cpt) > limit) {
        bodies.push(buffer);
        const overlap = part.prose ? tailOverlap(buffer, o.overlapTokens, cpt) : "";
        const withOverlap = overlap ? `${overlap}\n\n${part.text}` : part.text;
        buffer = estimateTokens(withOverlap, cpt) <= limit ? withOverlap : part.text;
      } else {
        buffer = candidate;
      }
    }
    if (buffer) {
      const prev = bodies[bodies.length - 1];
      const merged = prev ? `${prev}\n\n${buffer}` : "";
      if (prev && estimateTokens(buffer, cpt) < o.minTokens && estimateTokens(merged, cpt) <= limit) {
        bodies[bodies.length - 1] = merged;
      } else {
        bodies.push(buffer);
      }
    }
    for (const body of bodies) {
      const embedText = prefix + body;
      const id = createHash("sha256")
        .update(`${o.source}\u0000${section.path.join("/")}\u0000${body}`)
        .digest("hex")
        .slice(0, 16);
      chunks.push({
        id,
        source: o.source,
        index: chunks.length,
        headingPath: section.path,
        body,
        embedText,
        tokens: estimateTokens(embedText, cpt),
      });
    }
  }
  return chunks;
}

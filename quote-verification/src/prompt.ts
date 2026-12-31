// src/prompt.ts
import type { Section } from "./sources";

export function systemPrompt(sources: Section[]): string {
  const documents = sources
    .map((s) => `<section id="${s.id}" title="${s.title}">\n${s.text}\n</section>`)
    .join("\n");

  return `You answer customer questions for the bike rental Spokeworks.
Use only the following rental terms, no general knowledge.

<documents>
${documents}
</documents>

Rules:
1. Back every statement with a verbatim quote from exactly one section.
2. Copy quotes character by character, without shortening or rephrasing them.
3. If the answer is not in the documents, set "answer" to null.

Reply only with JSON in this format:
{"answer": "short answer or null", "citations": [{"section": "A1", "quote": "verbatim quote"}]}`;
}

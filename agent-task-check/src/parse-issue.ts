// src/parse-issue.ts
// Splits the body of an issue that was created with a GitHub issue form.
// GitHub writes each field as "### <label>" followed by the answer,
// empty fields show up as "_No response_".

export type Sections = Map<string, string>;

const EMPTY = '_No response_';

export function parseIssueBody(body: string): Sections {
  const sections: Sections = new Map();
  let current: string | null = null;
  let lines: string[] = [];

  const flush = () => {
    if (current !== null) {
      const text = lines.join('\n').trim();
      sections.set(current, text === EMPTY ? '' : text);
    }
  };

  for (const line of body.replace(/\r\n/g, '\n').split('\n')) {
    const heading = /^###\s+(.+?)\s*$/.exec(line);
    if (heading) {
      flush();
      current = heading[1];
      lines = [];
    } else if (current !== null) {
      lines.push(line);
    }
  }
  flush();
  return sections;
}

// Reads paths from a free-text field: one path per line, optionally prefixed with "-".
export function parseList(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.replace(/^[-*]\s*/, '').replace(/`/g, '').trim())
    .filter((l) => l.length > 0);
}

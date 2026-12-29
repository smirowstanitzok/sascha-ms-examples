// test/attack.ts
// Builds an operation in which every fragment embeds the previous one twice.
// The document grows linearly, the response exponentially.
export function doublingQuery(levels: number): string {
  let source = `query Chain { book(id: "1") { ...F${levels} } }\n`;
  source += 'fragment F0 on Book { id title }\n';
  for (let i = 1; i <= levels; i++) {
    source += `fragment F${i} on Book { recommendation { ...F${i - 1} } similar { ...F${i - 1} } }\n`;
  }
  return source;
}

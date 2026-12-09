// src/search.ts
import { asQuery, defaultConfig, embedAll } from './embed.js';
import { loadIndex } from './store.js';
import { topK } from './vector.js';

const question = process.argv.slice(2).join(' ').trim();
if (!question) {
  console.error('Usage: npm run search -- "your question"');
  process.exit(1);
}

const index = await loadIndex(process.env.INDEX_FILE ?? 'notes-index.json');
if (!index) {
  console.error('No index found. Run "npm run index" first.');
  process.exit(1);
}
if (index.model !== defaultConfig.model || index.dims !== defaultConfig.dims) {
  console.error(`Index was built with ${index.model}/${index.dims}. Please re-index.`);
  process.exit(1);
}

const [q] = await embedAll([asQuery(question)]);
const hits = topK(q, index.chunks.map((c) => ({ vector: c.vector, item: c })), 5, 0.3);

if (hits.length === 0) console.log('No matching section found.');
for (const { item, score } of hits) {
  console.log(`${score.toFixed(2)}  ${item.file} › ${item.heading}`);
  console.log(`      ${item.text.replace(/\s+/g, ' ').slice(0, 120)}…\n`);
}

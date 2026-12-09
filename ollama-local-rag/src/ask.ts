// src/ask.ts
import { answerQuestion, defaultRagConfig } from './answer.js';
import { loadIndex } from './store.js';

const question = process.argv.slice(2).join(' ').trim();
if (!question) {
  console.error('Usage: npm run ask -- "your question"');
  process.exit(1);
}

const index = await loadIndex(process.env.INDEX_FILE ?? 'notes-index.json');
const { model, dims } = defaultRagConfig.embed;
if (!index || index.model !== model || index.dims !== dims) {
  console.error('No matching index found. Run "npm run index" first.');
  process.exit(1);
}

const started = Date.now();
const result = await answerQuestion(question, index);

console.log(result.answer);
if (result.sources.length > 0) {
  console.log('\nSources:');
  for (const s of result.sources) console.log(`  [${s.n}] ${s.file} › ${s.heading} (${s.score.toFixed(2)})`);
}
console.error(`\n(${result.answered ? 'answered' : 'not answered'}, locally in ${((Date.now() - started) / 1000).toFixed(1)} s)`);

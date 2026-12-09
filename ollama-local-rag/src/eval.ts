// src/eval.ts
import { readFile } from 'node:fs/promises';
import { answerQuestion } from './answer.js';
import { score, type Case, type Score } from './score.js';
import { loadIndex } from './store.js';

const cases = JSON.parse(await readFile(process.argv[2] ?? 'eval/questions.json', 'utf8')) as Case[];
const index = await loadIndex(process.env.INDEX_FILE ?? 'notes-index.json');
if (!index) throw new Error('No index found. Run "npm run index" first.');

const scores: Score[] = [];
for (const c of cases) {
  const s = score(c, await answerQuestion(c.question, index));
  scores.push(s);
  const mark = s.retrievalHit && s.citedRight && s.abstainedRight ? 'OK  ' : 'FAIL';
  console.log(`${mark} ${c.question}`);
}

const pct = (key: keyof Score) => `${Math.round((100 * scores.filter((s) => s[key]).length) / scores.length)} %`;
console.log(`\nRetrieval ${pct('retrievalHit')} · Citations ${pct('citedRight')} · Abstention ${pct('abstainedRight')}`);

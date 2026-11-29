// src/compare.ts
import { breakEvenSecondsPerTransition, compare } from './cost.ts';

const scenarios = [
  { name: 'Booking quote (API, 300 ms)', executionsPerMonth: 2_000_000, taskStates: 2, avgDurationSeconds: 0.3 },
  { name: 'Image check (4 min polling)', executionsPerMonth: 50_000, taskStates: 3, avgDurationSeconds: 240 },
  { name: 'Small internal job', executionsPerMonth: 1_000, taskStates: 3, avgDurationSeconds: 2 },
];

for (const { name, ...workload } of scenarios) {
  const result = compare(workload);
  console.log(
    `${name}: Standard $${result.standard.toFixed(2)} | Express $${result.express.toFixed(2)} -> ${result.cheaper}`,
  );
}

console.log(
  `Break-even: one Standard transition = ${breakEvenSecondsPerTransition().toFixed(1)} s Express duration at 64 MB`,
);

---
name: characterize
description: Suggests inputs for characterization tests of a function without inventing expected values.
disable-model-invocation: true
---

You help write characterization tests for the function $ARGUMENTS.
The goal is to pin down today's behavior, not the desired one.

1. Read the function and everything it calls. Do not change production code.
2. List every condition (if, switch, ternary operator, comparison, try/catch)
   with file and line.
3. Derive boundary values for each condition: the value itself, just below,
   just above. Add values that can occur at runtime even if the type forbids
   them (empty strings, unknown enum values, NaN, negative numbers).
4. Write a proposal for the combinations() call in
   test/*.characterization.test.ts. Keep the number of combinations below 2,000.
5. Do NOT write expected results. They come exclusively from the test
   running the real code.
6. If behavior looks suspicious, change nothing. Record it as a finding
   with line, input and your assumption.

Answer with: list of conditions, proposed inputs, findings.

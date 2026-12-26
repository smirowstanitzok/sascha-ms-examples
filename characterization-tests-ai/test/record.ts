// test/record.ts
// Calls the function for every input and writes input and result
// (or the error message) on one line. This becomes the golden master.
export function record<I>(inputs: I[], fn: (input: I) => unknown): string {
  const lines = inputs.map((input) => {
    let output: string;
    try {
      output = JSON.stringify(fn(input));
    } catch (error) {
      output = `ERROR ${(error as Error).message}`;
    }
    return `${JSON.stringify(input)} => ${output}`;
  });
  return lines.join('\n') + '\n';
}

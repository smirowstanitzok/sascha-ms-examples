// test/combinations.ts
// Builds the Cartesian product of all values: every combination exactly once.
type Options = Record<string, readonly unknown[]>;
type Combination<T extends Options> = { [K in keyof T]: T[K][number] };

export function combinations<T extends Options>(options: T): Combination<T>[] {
  return Object.entries(options).reduce<Record<string, unknown>[]>(
    (acc, [key, values]) => acc.flatMap((combo) => values.map((value) => ({ ...combo, [key]: value }))),
    [{}],
  ) as Combination<T>[];
}

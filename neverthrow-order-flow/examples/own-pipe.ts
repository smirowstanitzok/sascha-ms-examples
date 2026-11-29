// examples/own-pipe.ts
// Minimal variant without a library, based on the hand-written Result type
export type Ok<T> = { readonly ok: true; readonly value: T };
export type Err<E> = { readonly ok: false; readonly error: E };
export type Result<T, E> = Ok<T> | Err<E>;

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value });
export const err = <E>(error: E): Err<E> => ({ ok: false, error });

type Step<A, B, F> = (value: A) => Result<B, F> | Promise<Result<B, F>>;

// One step after another; the first Err ends the chain
export async function andThen<A, E, B, F>(
  previous: Result<A, E> | Promise<Result<A, E>>,
  step: Step<A, B, F>,
): Promise<Result<B, E | F>> {
  const result = await previous;
  return result.ok ? step(result.value) : result;
}

// Example: three steps, each with its own error type
const parse = (s: string): Result<number, 'NaN'> =>
  Number.isNaN(Number(s)) ? err('NaN') : ok(Number(s));
const positive = (n: number): Result<number, 'Negative'> => (n < 0 ? err('Negative') : ok(n));
const half = async (n: number): Promise<Result<number, never>> => ok(n / 2);

export const demo: Promise<Result<number, 'NaN' | 'Negative'>> = andThen(
  andThen(andThen(ok('42'), parse), positive),
  half,
);

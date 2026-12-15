/**
 * atelier logs the cost of each LLM call in nano-dollars (a BigInt here).
 * Written to the micro-dollar, rounded half up, without going through a float.
 */
export function dollars(nanoDollars: bigint): string {
  if (nanoDollars < 0n) {
    throw new RangeError(`A cost cannot be negative: ${nanoDollars}`);
  }
  const micro = (nanoDollars + 500n) / 1000n;
  const entier = micro / 1_000_000n;
  const reste = (micro % 1_000_000n).toString().padStart(6, "0");
  return `$${entier}.${reste}`;
}

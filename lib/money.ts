/** All money is integer cents. Never floats. */

export function formatMoney(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  return `${sign}$${(abs / 100).toFixed(2)}`;
}

export function percentOf(cents: number, pct: number): number {
  return Math.round((cents * pct) / 100);
}

/** Largest-remainder split of `total` cents across weights (BigInt-safe for large values). */
export function splitCents(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || weights.length === 0) return weights.map(() => 0);
  const totalBig = BigInt(Math.round(total));
  const sumBig = BigInt(sum);
  const shares = weights.map((w) => {
    const num = totalBig * BigInt(Math.round(w));
    return { floor: Number(num / sumBig), rem: num % sumBig };
  });
  let allocated = shares.reduce((a, s) => a + s.floor, 0);
  const order = shares.map((s, i) => ({ i, rem: s.rem })).sort((a, b) => (a.rem > b.rem ? -1 : a.rem < b.rem ? 1 : 0));
  const result = shares.map((s) => s.floor);
  let k = 0;
  while (allocated < total) {
    result[order[k % order.length].i] += 1;
    allocated += 1;
    k += 1;
  }
  return result;
}

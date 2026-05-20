const MASK = (1n << 64n) - 1n;

export class SeededRNG {
  private state: bigint;

  constructor(seed: number | bigint) {
    const s = BigInt(seed);
    this.state = s === 0n ? 1n : s;
  }

  next(): bigint {
    let s = this.state;
    s = (s ^ ((s << 13n) & MASK)) & MASK;
    s = (s ^ (s >> 7n)) & MASK;
    s = (s ^ ((s << 17n) & MASK)) & MASK;
    this.state = s;
    return s;
  }

  nextDouble(): number {
    return Number(this.next() >> 11n) * (1.0 / 2 ** 53);
  }

  nextInt(n: number): number {
    if (n <= 0) return 0;
    return Number(this.next() % BigInt(n));
  }

  weightedChoice<T>(items: [T, number][]): T | null {
    if (items.length === 0) return null;
    const total = items.reduce((s, [, w]) => s + w, 0);
    if (total <= 0) return items[this.nextInt(items.length)][0];
    let r = this.nextDouble() * total;
    for (const [item, w] of items) {
      r -= w;
      if (r <= 0) return item;
    }
    return items[items.length - 1][0];
  }

  shuffle<T>(arr: T[]): T[] {
    const result = [...arr];
    for (let i = result.length - 1; i >= 1; i--) {
      const j = this.nextInt(i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  randomElement<T>(arr: T[]): T | null {
    if (arr.length === 0) return null;
    return arr[this.nextInt(arr.length)];
  }
}

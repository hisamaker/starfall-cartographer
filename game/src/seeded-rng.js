// Seeded deterministic random number generator: every shuffle, map and reward
// in a run derives from one visible seed, so a run can be replayed exactly.
export function hashSeedText(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class SeededRng {
  constructor(seed) {
    this.state = (typeof seed === 'number' ? seed >>> 0 : hashSeedText(seed)) || 2654435769;
    this.calls = 0;
  }
  nextUint() {
    // xorshift32: tiny, fast, and identical in every browser and in Node.
    let x = this.state >>> 0;
    x ^= (x << 13) >>> 0;
    x ^= x >>> 17;
    x ^= (x << 5) >>> 0;
    this.state = x >>> 0;
    this.calls += 1;
    return this.state;
  }
  nextFloat() {
    return this.nextUint() / 4294967296;
  }
  nextInt(minInclusive, maxInclusive) {
    if (maxInclusive < minInclusive) throw new RangeError('empty integer range');
    const span = maxInclusive - minInclusive + 1;
    return minInclusive + Math.floor(this.nextFloat() * span);
  }
  chance(probability) {
    return this.nextFloat() < probability;
  }
  pick(items) {
    if (!items.length) return undefined;
    return items[Math.floor(this.nextFloat() * items.length)];
  }
  shuffle(items) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.nextFloat() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }
  weightedPick(entries) {
    // entries: [{ value, weight }] with positive weights.
    let total = 0;
    for (const e of entries) total += Math.max(0, e.weight);
    if (total <= 0) return entries.length ? entries[0].value : undefined;
    let roll = this.nextFloat() * total;
    for (const e of entries) {
      roll -= Math.max(0, e.weight);
      if (roll < 0) return e.value;
    }
    return entries[entries.length - 1].value;
  }
  fork(label) {
    return new SeededRng((this.state ^ hashSeedText(label)) >>> 0);
  }
}

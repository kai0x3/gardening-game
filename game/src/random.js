// A small deterministic random source (mulberry32) so a seed always grows the same garden:
// the same ?seed= in the address bar stages the same screenshots every time.
export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return {
    next() {
      state = (state + 0x6d2b79f5) | 0;
      let value = Math.imul(state ^ (state >>> 15), state | 1);
      value = (value ^ (value + Math.imul(value ^ (value >>> 7), value | 61))) ^ value;
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}

/** A stable hash of (seed, day) so each day's weather is fixed for a seed. */
export function hashDay(seed, day) {
  let value = ((seed >>> 0) ^ Math.imul(day + 1, 0x9e3779b1)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

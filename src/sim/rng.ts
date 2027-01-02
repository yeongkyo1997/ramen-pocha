/** 시드 난수(mulberry32). [0, 1) 값과 다음 상태를 돌려준다. */
export function nextRandom(state: number): readonly [number, number] {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(next ^ (next >>> 15), next | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

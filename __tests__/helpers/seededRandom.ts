/** Deterministic replacement for Math.random (Park-Miller generator). */
export function createSeededRandom(seed: number): () => number {
  let state = seed;

  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

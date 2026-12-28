/** Repeatable "random", so an effect looks the same on every render. */
export const seededRandom = (seed) => {
  const x = Math.sin(seed) * 10000
  return x - Math.floor(x)
}

export const seededBetween = (seed, min, max) => min + seededRandom(seed) * (max - min)

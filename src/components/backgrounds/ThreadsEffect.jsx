import { seededBetween, seededRandom } from './random.js'

const STRAND_COUNT = 120

const strands = Array.from({ length: STRAND_COUNT }).map((_, index) => {
  const seed = (index + 1) * 1.137
  const left = seededBetween(seed * 1.11, 0, 100)
  const duration = seededBetween(seed * 1.73, 10, 24)
  const delay = seededBetween(seed * 2.07, -12, 0)
  const width = seededBetween(seed * 2.63, 1, 3)
  const opacity = seededBetween(seed * 3.01, 0.25, 0.65)
  const blur = seededBetween(seed * 3.57, 0.1, 6)
  const intensity = seededBetween(seed * 4.13, 40, 75)
  const direction = seededRandom(seed * 4.79) > 0.5 ? 'alternate-reverse' : 'alternate'
  return {
    id: `thread-${index}`,
    style: {
      '--strand-left': `${left}%`,
      '--strand-duration': `${duration}s`,
      '--strand-delay': `${delay}s`,
      '--strand-width': `${width}px`,
      '--strand-opacity': opacity,
      '--strand-blur': `${blur}px`,
      '--strand-intensity': `${intensity}%`,
      '--strand-direction': direction,
    },
  }
})

export default function ThreadsEffect() {
  return strands.map((strand) => <div key={strand.id} className="threads__strand" style={strand.style} />)
}

// Mondes, niveaux et règles de Cache-cache (aucune dépendance à React).

export type WorldId = 'matin' | 'midi' | 'couchant' | 'nuit'
export type HideoutKind = 'bush' | 'pot' | 'basket' | 'pumpkin' | 'box' | 'snow'

export const WORLDS: { id: WorldId; name: string; hideouts: HideoutKind[] }[] = [
  { id: 'matin', name: 'Matin au potager', hideouts: ['bush'] },
  { id: 'midi', name: 'Midi sur la terrasse', hideouts: ['pot', 'basket'] },
  { id: 'couchant', name: 'Coucher de soleil', hideouts: ['pumpkin'] },
  { id: 'nuit', name: "Nuit d'hiver", hideouts: ['box', 'snow'] },
]

export interface Level {
  world: number
  /** nombre de cachettes */
  spots: number
  swaps: number
  /** durée d'un échange (ms) */
  speed: number
  fakeEars?: boolean
  feint?: boolean
  tunnel?: boolean
}

export const ROUNDS = 3

export const LEVELS: Level[] = [
  { world: 0, spots: 3, swaps: 4, speed: 620 },
  { world: 0, spots: 3, swaps: 7, speed: 520 },
  { world: 0, spots: 4, swaps: 7, speed: 520 },
  { world: 1, spots: 4, swaps: 8, speed: 460 },
  { world: 1, spots: 4, swaps: 9, speed: 430, fakeEars: true },
  { world: 1, spots: 5, swaps: 9, speed: 430, feint: true },
  { world: 2, spots: 5, swaps: 10, speed: 390, feint: true, fakeEars: true },
  { world: 2, spots: 5, swaps: 10, speed: 390, tunnel: true },
  { world: 2, spots: 6, swaps: 11, speed: 370, tunnel: true, feint: true },
  { world: 3, spots: 6, swaps: 12, speed: 340, fakeEars: true, feint: true },
  { world: 3, spots: 6, swaps: 13, speed: 310, tunnel: true, fakeEars: true },
  { world: 3, spots: 6, swaps: 15, speed: 280, tunnel: true, fakeEars: true, feint: true },
]

/** Le défi sans fin devient plus dur à chaque manche réussie. */
export function endlessLevel(done: number): Level {
  return {
    world: Math.floor(done / 3) % WORLDS.length,
    spots: Math.min(6, 3 + Math.floor(done / 2)),
    swaps: Math.min(18, 4 + Math.floor(done * 1.2)),
    speed: Math.max(230, 600 - done * 30),
    fakeEars: done >= 4,
    feint: done >= 5,
    tunnel: done >= 6,
  }
}

/** Centres des cachettes, en % de la scène. */
export const LAYOUTS: Record<number, [number, number][]> = {
  3: [[19, 66], [50, 66], [81, 66]],
  4: [[28, 52], [72, 52], [28, 80], [72, 80]],
  5: [[19, 52], [50, 52], [81, 52], [32, 80], [68, 80]],
  6: [[19, 52], [50, 52], [81, 52], [19, 80], [50, 80], [81, 80]],
}

export type Move =
  | { type: 'swap'; a: number; b: number; fakeEars?: number }
  | { type: 'feint'; a: number }
  | { type: 'tunnel'; a: number; b: number }

const randomInt = (n: number, rand: () => number) => Math.floor(rand() * n)
const otherThan = (n: number, not: number, rand: () => number) => {
  const v = randomInt(n - 1, rand)
  return v >= not ? v + 1 : v
}

/**
 * Prépare le mélange. Les nombres désignent des emplacements (pas des cachettes).
 * `start` est l'emplacement de départ de Chipie ; renvoie aussi son emplacement final.
 */
export function planShuffle(level: Level, start: number, rand: () => number = Math.random): { moves: Move[]; end: number } {
  const moves: Move[] = []
  let at = start
  let tunnels = 0
  let lastPair = ''
  for (let i = 0; i < level.swaps; i++) {
    // les ruses n'arrivent jamais sur le tout premier mouvement
    if (i > 1 && level.feint && rand() < 0.14) moves.push({ type: 'feint', a: randomInt(level.spots, rand) })
    if (i > 1 && level.tunnel && tunnels < 2 && (rand() < 0.16 || (tunnels === 0 && i === level.swaps - 2))) {
      const b = otherThan(level.spots, at, rand)
      moves.push({ type: 'tunnel', a: at, b })
      at = b
      tunnels++
      lastPair = ''
      continue
    }
    // Chipie bouge souvent, sinon le jeu serait trop simple
    let a = rand() < 0.55 ? at : randomInt(level.spots, rand)
    let b = otherThan(level.spots, a, rand)
    // éviter d'annuler l'échange précédent
    if ([a, b].sort().join() === lastPair) {
      a = otherThan(level.spots, b, rand)
      if (a === b) b = otherThan(level.spots, a, rand)
    }
    lastPair = [a, b].sort().join()
    const move: Move = { type: 'swap', a, b }
    if (at === a) at = b
    else if (at === b) at = a
    if (level.fakeEars && rand() < 0.2) move.fakeEars = otherThan(level.spots, at, rand)
    moves.push(move)
  }
  return { moves, end: at }
}

// ── Mode « Dans le jardin » ──

export const SEEK_ROUNDS = 5
export const SEEK_TRIES = 5
export const SEEK_SPOTS = [9, 10, 11, 12, 12]

export interface Spot { x: number; y: number; kind: HideoutKind }

/** Cachettes réparties dans le paysage (en %), sur une grille bousculée. */
export function seekSpots(count: number, kinds: HideoutKind[], rand: () => number = Math.random): Spot[] {
  const cells: [number, number][] = []
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) cells.push([18 + col * 32, 36 + row * 17.5])
  cells.sort(() => rand() - 0.5)
  return cells.slice(0, count)
    .map(([x, y]) => ({ x: x + (rand() - 0.5) * 9, y: y + (rand() - 0.5) * 5, kind: kinds[randomInt(kinds.length, rand)] }))
    .sort((a, b) => a.y - b.y)
}

export interface Heat { label: string; icon: string; level: 0 | 1 | 2 | 3 }

export function heat(a: Spot, b: Spot): Heat {
  // la scène est plus haute que large
  const d = Math.hypot(a.x - b.x, (a.y - b.y) * 1.3)
  if (d < 27) return { label: 'Brûlant !', icon: '🔥', level: 3 }
  if (d < 40) return { label: 'Chaud', icon: '☀️', level: 2 }
  if (d < 58) return { label: 'Tiède', icon: '🌤️', level: 1 }
  return { label: 'Froid', icon: '❄️', level: 0 }
}

/** Étoiles d'une manche selon le nombre de cachettes soulevées. */
export const seekStars = (tries: number) => (tries <= 2 ? 3 : tries <= 3 ? 2 : 1)

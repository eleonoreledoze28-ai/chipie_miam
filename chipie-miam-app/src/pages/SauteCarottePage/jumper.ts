// Logique pure de Saute-carotte : Chipie rebondit de plateforme en plateforme jusqu'à la lune.
// Les hauteurs montent vers le haut (0 = le sol du potager).

export const W = 360
export const H = 520
export const PX_PER_M = 10
export const MOON_M = 1000
export const PLATFORM_W = 64

const GRAVITY = 0.36
const BOUNCE = 10.6 // hauteur maximale : environ 156 px
const TRAMPOLINE = 15.5
const MAX_VX = 7
const HALF_W = 15

export type PlatformKind = 'salad' | 'carrot' | 'cloud' | 'mushroom' | 'swing' | 'ground' | 'moon'
export type EnemyKind = 'bee' | 'crow' | 'storm' | 'meteor'

export interface Platform {
  id: number
  kind: PlatformKind
  x: number // centre
  y: number
  w: number
  vx: number
  /** images écoulées depuis qu'elle a cédé (0 = intacte) */
  broken: number
}
export interface Enemy { id: number; kind: EnemyKind; x: number; y: number; baseY: number; vx: number; t: number }
export interface Item { id: number; kind: 'carrot' | 'bird'; x: number; y: number; taken: boolean }

export const ZONES = [
  { from: 0, name: 'Le potager' },
  { from: 120, name: 'La cime des arbres' },
  { from: 280, name: 'Dans les nuages' },
  { from: 480, name: 'Le coucher de soleil' },
  { from: 700, name: "L'espace étoilé" },
  { from: MOON_M, name: 'Au-delà de la lune' },
]
export const zoneIndex = (m: number) => {
  let i = 0
  while (i + 1 < ZONES.length && m >= ZONES[i + 1].from) i++
  return i
}

export type GameEvent =
  | { type: 'bounce'; x: number; y: number; kind: PlatformKind; climbed: boolean }
  | { type: 'carrot' | 'bird' | 'rescue'; x: number; y: number }
  | { type: 'hit'; x: number; y: number; kind: EnemyKind }
  | { type: 'moon' | 'dead' }

export interface Game {
  tick: number
  x: number
  y: number
  vx: number
  vy: number
  targetX: number
  camY: number
  maxY: number
  lastLanding: number
  lives: number
  invuln: number
  carrots: number
  bonus: number
  bird: boolean
  /** images restantes de transport par l'oiseau */
  rescue: number
  moon: boolean
  dead: boolean
  platforms: Platform[]
  enemies: Enemy[]
  items: Item[]
  top: number
  nextEnemyAt: number
  nextBirdAt: number
  nextId: number
}

export const altitude = (g: Game) => Math.floor(g.maxY / PX_PER_M)
export const scoreOf = (g: Game) => altitude(g) + g.carrots * 10 + g.bonus

function platform(g: Game, kind: PlatformKind, x: number, y: number, w = PLATFORM_W, vx = 0) {
  g.platforms.push({ id: g.nextId++, kind, x, y, w, vx, broken: 0 })
}

function pickKind(m: number, rand: () => number): PlatformKind {
  const r = rand()
  if (r < 0.07) return 'mushroom'
  if (m < 40) return 'salad'
  const moving = m < 120 ? 0.08 : 0.2
  const fragile = m < 120 ? 0.1 : 0.22
  if (r < 0.07 + moving) return 'swing'
  if (r < 0.07 + moving + fragile) return m < 280 ? 'carrot' : rand() < 0.65 ? 'cloud' : 'carrot'
  return 'salad'
}

/** Construit le ciel jusqu'à un écran au-dessus de la vue. */
function generate(g: Game, rand: () => number) {
  while (g.top < g.camY + H * 2) {
    const m = g.top / PX_PER_M
    // l'écart reste toujours inférieur à la hauteur d'un rebond (156 px)
    const hard = Math.min(1, m / 700)
    let y = g.top + 58 + hard * 28 + rand() * (30 + hard * 18)
    const moonY = MOON_M * PX_PER_M
    if (g.top < moonY && y > moonY - 50) {
      if (moonY - g.top <= 125) {
        platform(g, 'moon', W / 2, moonY, W)
        g.top = moonY
        continue
      }
      y = (g.top + moonY) / 2
    }
    const kind = pickKind(m, rand)
    const w = kind === 'mushroom' ? 48 : PLATFORM_W - hard * 14
    const x = w / 2 + 6 + rand() * (W - w - 12)
    platform(g, kind, x, y, w, kind === 'swing' ? (rand() < 0.5 ? -1 : 1) * (0.8 + hard) : 0)
    g.top = y

    if (rand() < 0.32) g.items.push({ id: g.nextId++, kind: 'carrot', x: x + (rand() - 0.5) * 40, y: y + 30 + rand() * 60, taken: false })
    if (y >= g.nextBirdAt) {
      g.items.push({ id: g.nextId++, kind: 'bird', x: 40 + rand() * (W - 80), y: y + 40, taken: false })
      g.nextBirdAt = y + 2200 + rand() * 900
    }
    if (y >= g.nextEnemyAt) {
      const kinds: EnemyKind[] = m < 280 ? ['bee'] : m < 480 ? ['crow', 'bee'] : m < 700 ? ['storm', 'crow'] : ['meteor', 'storm']
      const enemy = kinds[Math.floor(rand() * kinds.length)]
      const speed = enemy === 'storm' ? 0.5 : enemy === 'meteor' ? 1.9 : enemy === 'crow' ? 1.5 : 0.9
      g.enemies.push({ id: g.nextId++, kind: enemy, x: 30 + rand() * (W - 60), y: y + 45, baseY: y + 45, vx: rand() < 0.5 ? -speed : speed, t: rand() * 100 })
      g.nextEnemyAt = y + 620 - hard * 250 + rand() * 300
    }
  }
}

export function createGame(rand: () => number = Math.random): Game {
  const g: Game = {
    tick: 0, x: W / 2, y: 0, vx: 0, vy: BOUNCE, targetX: W / 2, camY: -60, maxY: 0, lastLanding: 0,
    lives: 3, invuln: 0, carrots: 0, bonus: 0, bird: false, rescue: 0, moon: false, dead: false,
    platforms: [], enemies: [], items: [], top: 0, nextEnemyAt: 700, nextBirdAt: 1500, nextId: 1,
  }
  platform(g, 'ground', W / 2, 0, W)
  generate(g, rand)
  return g
}

/** Avance d'une image (60 par seconde). */
export function step(g: Game, rand: () => number = Math.random): GameEvent[] {
  const events: GameEvent[] = []
  if (g.dead) return events
  g.tick++

  // ── Déplacement : Chipie glisse vers le doigt ──
  const wanted = Math.max(-MAX_VX, Math.min(MAX_VX, (g.targetX - g.x) * 0.18))
  g.vx += (wanted - g.vx) * 0.35
  g.x = Math.max(HALF_W, Math.min(W - HALF_W, g.x + g.vx))

  const prevY = g.y
  if (g.rescue > 0) {
    g.rescue--
    g.vy = 7
    if (g.rescue === 0) g.vy = BOUNCE
  } else {
    g.vy = Math.max(-11, g.vy - GRAVITY)
  }
  g.y += g.vy
  if (g.invuln > 0) g.invuln--

  // ── Plateformes ──
  for (const p of g.platforms) {
    if (p.broken > 0) p.broken++
    if (p.vx) {
      p.x += p.vx
      if (p.x < p.w / 2 || p.x > W - p.w / 2) p.vx = -p.vx
    }
  }
  // la lune ne se manque pas : y arriver suffit pour s'y poser
  const moonY = MOON_M * PX_PER_M
  if (!g.moon && g.y >= moonY) {
    g.moon = true
    g.bonus += 500
    g.y = moonY
    g.vy = TRAMPOLINE + 1
    g.lastLanding = moonY
    events.push({ type: 'bounce', x: g.x, y: moonY, kind: 'moon', climbed: true }, { type: 'moon' })
  } else if (g.vy < 0 && g.rescue === 0) {
    const p = g.platforms.find(q => q.broken === 0 && prevY >= q.y && g.y <= q.y && Math.abs(g.x - q.x) <= q.w / 2 + HALF_W - 5)
    if (p) {
      g.y = p.y
      g.vy = p.kind === 'mushroom' ? TRAMPOLINE : p.kind === 'moon' ? TRAMPOLINE + 1 : BOUNCE
      events.push({ type: 'bounce', x: g.x, y: p.y, kind: p.kind, climbed: p.y > g.lastLanding })
      g.lastLanding = p.y
      if (p.kind === 'carrot' || p.kind === 'cloud') p.broken = 1
    }
  }
  g.maxY = Math.max(g.maxY, g.y)

  // ── Caméra : monte en douceur, ne redescend jamais ──
  const goal = g.y - H * 0.42
  if (goal > g.camY) g.camY += (goal - g.camY) * 0.14
  g.camY = Math.max(g.camY, g.y - H * 0.72)

  // ── Habitants du ciel et friandises ──
  for (const e of g.enemies) {
    e.t++
    e.x += e.vx
    if (e.x < 24 || e.x > W - 24) e.vx = -e.vx
    e.y = e.baseY + (e.kind === 'bee' ? Math.sin(e.t * 0.07) * 16 : e.kind === 'crow' ? Math.sin(e.t * 0.04) * 8 : 0)
    if (g.invuln === 0 && g.rescue === 0 && Math.abs(e.x - g.x) < 27 && Math.abs(e.y - (g.y + 20)) < 28) {
      g.lives--
      g.invuln = 90
      events.push({ type: 'hit', x: e.x, y: e.y, kind: e.kind })
      // petit recul : on peut encore se rattraper
      g.vy = Math.min(g.vy, 2)
      if (g.lives <= 0) {
        g.dead = true
        events.push({ type: 'dead' })
        return events
      }
    }
  }
  for (const it of g.items) {
    if (it.taken || Math.abs(it.x - g.x) > 28 || Math.abs(it.y - (g.y + 20)) > 32) continue
    it.taken = true
    if (it.kind === 'carrot') g.carrots++
    else if (g.bird) g.bonus += 25
    else g.bird = true
    events.push({ type: it.kind, x: it.x, y: it.y })
  }

  // ── Chute ──
  if (g.y < g.camY - 40 && g.rescue === 0) {
    if (g.bird) {
      g.bird = false
      g.rescue = 75
      g.invuln = 150
      g.y = g.camY - 30
      events.push({ type: 'rescue', x: g.x, y: g.y })
    } else {
      g.dead = true
      events.push({ type: 'dead' })
      return events
    }
  }

  const floor = g.camY - 80
  g.platforms = g.platforms.filter(p => p.y > floor && p.broken < 50)
  g.enemies = g.enemies.filter(e => e.baseY > floor)
  g.items = g.items.filter(i => !i.taken && i.y > floor)
  generate(g, rand)
  return events
}

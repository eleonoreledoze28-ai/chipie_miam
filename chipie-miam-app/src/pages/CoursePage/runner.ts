// Logique pure de la Course d'obstacles : physique, apparition des obstacles, boss.
// Aucune dépendance au navigateur : le dessin est dans art.ts, l'écran dans CoursePage.tsx.

export const CW = 400
export const CH = 280
export const GROUND_Y = 232
export const CHIPIE_X = 92
export const BOSS_EVERY = 500 // mètres
export const PX_PER_M = 12
export const GLIDE_MAX = 75

const GRAVITY = 0.6
const JUMP_1 = 10.5
const JUMP_2 = 8.8
const STAND_H = 36
const DUCK_H = 19
const HALF_W = 12
const DUCK_FRAMES = 34
const BOSS_OBSTACLES = 7

export type WorldId = 'potager' | 'foret' | 'plage' | 'neige' | 'nuit'
export const WORLDS: { id: WorldId; name: string }[] = [
  { id: 'potager', name: 'Le potager' },
  { id: 'foret', name: 'La forêt' },
  { id: 'plage', name: 'La plage' },
  { id: 'neige', name: 'La neige' },
  { id: 'nuit', name: 'La nuit étoilée' },
]

export type ObstacleKind =
  | 'stump' | 'puddle' | 'rake' | 'can' | 'mower' | 'foxcub' | 'toxic'
  | 'sandcastle' | 'crab' | 'snowman' | 'snowball'
  | 'bees' | 'branch' | 'gull' | 'owl'
export type Kind = ObstacleKind | 'carrot' | 'food'

interface Spec { w: number; h: number; alt: number; vx: number; flying?: boolean }

export const SPECS: Record<Kind, Spec> = {
  stump: { w: 30, h: 28, alt: 0, vx: 0 },
  puddle: { w: 52, h: 6, alt: 0, vx: 0 },
  rake: { w: 32, h: 26, alt: 0, vx: 0 },
  can: { w: 34, h: 26, alt: 0, vx: 0 },
  mower: { w: 44, h: 28, alt: 0, vx: 1 },
  foxcub: { w: 42, h: 27, alt: 0, vx: 0.8 },
  toxic: { w: 28, h: 30, alt: 0, vx: 0 },
  sandcastle: { w: 36, h: 28, alt: 0, vx: 0 },
  crab: { w: 36, h: 20, alt: 0, vx: 0.6 },
  snowman: { w: 28, h: 38, alt: 0, vx: 0 },
  snowball: { w: 30, h: 30, alt: 0, vx: 1.1 },
  bees: { w: 38, h: 28, alt: 26, vx: 0.4, flying: true },
  branch: { w: 44, h: 260, alt: 27, vx: 0, flying: true },
  gull: { w: 40, h: 22, alt: 27, vx: 0.8, flying: true },
  owl: { w: 34, h: 28, alt: 27, vx: 0.6, flying: true },
  carrot: { w: 22, h: 22, alt: 0, vx: 0 },
  food: { w: 28, h: 28, alt: 0, vx: 0 },
}

const WORLD_GROUND: Record<WorldId, ObstacleKind[]> = {
  potager: ['stump', 'puddle', 'rake', 'can', 'mower', 'toxic'],
  foret: ['stump', 'puddle', 'foxcub', 'toxic', 'rake'],
  plage: ['sandcastle', 'crab', 'puddle', 'toxic', 'can'],
  neige: ['snowman', 'snowball', 'stump', 'puddle', 'toxic'],
  nuit: ['stump', 'foxcub', 'puddle', 'mower', 'toxic'],
}
const WORLD_AIR: Record<WorldId, ObstacleKind[]> = {
  potager: ['bees'],
  foret: ['branch', 'bees'],
  plage: ['gull'],
  neige: ['branch', 'gull'],
  nuit: ['owl', 'branch'],
}

export interface Entity {
  id: number
  kind: Kind
  x: number
  alt: number
  /** Indice d'image pour les aliments et les plantes toxiques */
  sprite: number
  done: boolean
  boss: boolean
}

export type MissionType = 'collect' | 'combo' | 'survive' | 'jump' | 'duck' | 'boss'
export interface Mission { type: MissionType; target: number; label: string }
export const MISSIONS: Mission[] = [
  { type: 'collect', target: 15, label: 'Attrape 15 friandises' },
  { type: 'combo', target: 10, label: '10 friandises sans te cogner' },
  { type: 'survive', target: 35, label: 'Tiens 35 secondes' },
  { type: 'jump', target: 15, label: 'Saute 15 fois' },
  { type: 'duck', target: 4, label: 'Baisse-toi 4 fois' },
  { type: 'boss', target: 1, label: 'Échappe au renard' },
]

export interface Input { jump: boolean; jumpHeld: boolean; duck: boolean; duckHeld: boolean }

export type GameEvent =
  | { type: 'jump' | 'jump2' | 'duck' | 'land' | 'glide' | 'dead' | 'bossStart' | 'bossEnd' | 'wind' | 'mission' }
  | { type: 'collect'; x: number; alt: number; pts: number; food: boolean; combo: number }
  | { type: 'hit'; x: number; alt: number; kind: Kind }

export interface Game {
  tick: number
  dist: number
  speed: number
  y: number
  vy: number
  jumps: number
  duck: number
  glideLeft: number
  gliding: boolean
  invuln: number
  lives: number
  score: number
  combo: number
  comboMax: number
  collected: number
  jumpCount: number
  duckCount: number
  bossCount: number
  worldIndex: number
  nextBossAt: number
  boss: { left: number; t: number } | null
  /** distance (px) à laquelle faire apparaître le prochain obstacle */
  nextSpawn: number
  windIn: number
  wind: number
  entities: Entity[]
  nextId: number
  mission: Mission
  missionDone: boolean
  dead: boolean
}

export function createGame(rand: () => number = Math.random): Game {
  return {
    tick: 0, dist: 0, speed: 3.4, y: 0, vy: 0, jumps: 0, duck: 0, glideLeft: GLIDE_MAX, gliding: false,
    invuln: 0, lives: 3, score: 0, combo: 0, comboMax: 0, collected: 0, jumpCount: 0, duckCount: 0,
    bossCount: 0, worldIndex: 0, nextBossAt: BOSS_EVERY, boss: null, nextSpawn: 220, windIn: 900, wind: 0,
    entities: [], nextId: 1, mission: MISSIONS[Math.floor(rand() * MISSIONS.length)], missionDone: false, dead: false,
  }
}

export const meters = (g: Game) => Math.floor(g.dist / PX_PER_M)
export const worldOf = (g: Game) => WORLDS[g.worldIndex % WORLDS.length]
export const multiplier = (combo: number) => 1 + Math.min(4, Math.floor(combo / 5))

export function missionProgress(g: Game): number {
  switch (g.mission.type) {
    case 'collect': return g.collected
    case 'combo': return g.comboMax
    case 'survive': return Math.floor(g.tick / 60)
    case 'jump': return g.jumpCount
    case 'duck': return g.duckCount
    case 'boss': return g.bossCount
  }
}

const pick = <T,>(list: T[], rand: () => number) => list[Math.floor(rand() * list.length)]

function add(g: Game, kind: Kind, x: number, alt: number, rand: () => number, boss = false) {
  g.entities.push({ id: g.nextId++, kind, x, alt, sprite: Math.floor(rand() * 1000), done: false, boss })
}

function addTreat(g: Game, x: number, alt: number, rand: () => number) {
  add(g, rand() < 0.4 ? 'food' : 'carrot', x, alt, rand)
}

/** Place l'obstacle suivant (et des friandises), puis fixe la distance du prochain. */
function spawn(g: Game, rand: () => number) {
  const world = worldOf(g).id
  const inBoss = !!g.boss
  const x = CW + 40
  const flying = rand() < (g.dist < 1500 ? 0.16 : 0.3)
  const kind = flying ? pick(WORLD_AIR[world], rand) : pick(WORLD_GROUND[world], rand)
  add(g, kind, x, SPECS[kind].alt, rand, inBoss)
  let extra = 0

  // deux petits obstacles rapprochés : un seul saut les franchit
  if (!inBoss && (kind === 'stump' || kind === 'toxic') && g.dist > 2500 && rand() < 0.2) {
    add(g, kind, x + 24, 0, rand)
    extra += 24
  }

  // les frames entre deux obstacles laissent toujours le temps de retomber
  const frames = (inBoss ? 54 : 64 - Math.min(12, (g.speed - 3.4) * 4)) + rand() * (inBoss ? 8 : 30)
  const gap = frames * g.speed + extra

  if (!inBoss) {
    const roll = rand()
    if (!flying && roll < 0.4) {
      // arc de friandises au-dessus de l'obstacle
      for (const [dx, alt] of [[-34, 52], [0, 76], [34, 52]]) addTreat(g, x + dx, alt, rand)
    } else if (flying && roll < 0.5) {
      // au ras du sol, sous l'obstacle volant : récompense celui qui se baisse
      for (const dx of [-18, 18]) addTreat(g, x + dx, 2, rand)
    } else if (roll < 0.62) {
      addTreat(g, x + gap * 0.5, rand() < 0.5 ? 4 : 62, rand)
    } else if (roll < 0.72) {
      // rangée haute : à parcourir en planant
      const start = x + gap + 20
      for (let i = 0; i < 6; i++) add(g, 'carrot', start + i * 28, 84, rand)
      extra = 20 + 6 * 28 + 40
      g.nextSpawn = g.dist + gap + extra
      return
    }
  }

  g.nextSpawn = g.dist + gap
}

function overlaps(g: Game, e: Entity, grab: boolean): boolean {
  const s = SPECS[e.kind]
  const height = g.duck > 0 && g.y === 0 ? DUCK_H : STAND_H
  const halfW = grab ? s.w / 2 + HALF_W : s.w * 0.36 + HALF_W - 3
  if (Math.abs(e.x - CHIPIE_X) >= halfW) return false
  const margin = grab ? -4 : 4
  return g.y + margin < e.alt + s.h && g.y + height - margin > e.alt
}

/** Avance le jeu d'une image (60 par seconde). */
export function step(g: Game, input: Input, rand: () => number = Math.random): GameEvent[] {
  const events: GameEvent[] = []
  if (g.dead) return events
  g.tick++

  // ── Chipie ──
  if (input.jump && g.jumps < 2) {
    g.vy = g.jumps === 0 ? JUMP_1 : JUMP_2
    events.push({ type: g.jumps === 0 ? 'jump' : 'jump2' })
    g.jumps++
    g.jumpCount++
    g.duck = 0
  }
  if (input.duck) {
    if (g.y > 0) g.vy = Math.min(g.vy, -9) // plongeon vers le sol
    g.duck = DUCK_FRAMES
    g.duckCount++
    events.push({ type: 'duck' })
  }
  if (input.duckHeld && g.duck > 0) g.duck = Math.max(g.duck, 8)

  const wasAir = g.y > 0
  g.vy -= GRAVITY
  const canGlide = input.jumpHeld && wasAir && g.vy < -1.2 && g.duck === 0 && g.glideLeft > 0
  if (canGlide) {
    if (!g.gliding) events.push({ type: 'glide' })
    g.vy = -1.2
    g.glideLeft--
  }
  g.gliding = canGlide
  g.y += g.vy
  if (g.y <= 0) {
    g.y = 0
    g.vy = 0
    g.jumps = 0
    g.glideLeft = GLIDE_MAX
    g.gliding = false
    if (wasAir) events.push({ type: 'land' })
  }
  if (g.duck > 0 && g.y === 0) g.duck--
  if (g.invuln > 0) g.invuln--

  // ── Vitesse, rafales, distance ──
  g.speed = Math.min(6.4, 3.4 + g.tick / 1400)
  if (g.wind > 0) g.wind--
  else if (!g.boss && --g.windIn <= 0) {
    g.wind = 100
    g.windIn = 800 + Math.floor(rand() * 600)
    events.push({ type: 'wind' })
  }
  const move = g.speed * (g.wind > 0 ? 1.15 : 1)
  const before = meters(g)
  g.dist += move
  if (Math.floor(meters(g) / 10) > Math.floor(before / 10)) g.score++

  // ── Boss : le renard revient à la fin de chaque monde ──
  if (!g.boss && meters(g) >= g.nextBossAt) {
    g.boss = { left: BOSS_OBSTACLES, t: 0 }
    g.wind = 0
    // on laisse le temps de voir arriver le renard
    g.nextSpawn = g.dist + 110 * g.speed
    events.push({ type: 'bossStart' })
  }
  if (g.boss) g.boss.t++

  if (g.dist >= g.nextSpawn) {
    if (!g.boss) spawn(g, rand)
    else if (g.boss.left > 0) {
      spawn(g, rand)
      g.boss.left--
    }
  }

  if (g.boss && g.boss.left === 0 && !g.entities.some(e => e.boss && e.x > CHIPIE_X - 40)) {
    g.boss = null
    g.bossCount++
    g.score += 100
    g.worldIndex++
    g.nextBossAt = meters(g) + BOSS_EVERY
    g.nextSpawn = g.dist + 130 * g.speed
    events.push({ type: 'bossEnd' })
  }

  // ── Obstacles et friandises ──
  for (const e of g.entities) {
    const s = SPECS[e.kind]
    e.x -= move + s.vx
    if (e.done) continue
    const treat = e.kind === 'carrot' || e.kind === 'food'
    if (!overlaps(g, e, treat)) continue
    if (treat) {
      e.done = true
      g.combo++
      g.comboMax = Math.max(g.comboMax, g.combo)
      g.collected++
      const pts = (e.kind === 'food' ? 15 : 10) * multiplier(g.combo)
      g.score += pts
      events.push({ type: 'collect', x: e.x, alt: e.alt, pts, food: e.kind === 'food', combo: g.combo })
    } else if (g.invuln === 0) {
      e.done = true
      g.lives--
      g.combo = 0
      g.invuln = 70
      events.push({ type: 'hit', x: e.x, alt: s.flying ? 30 : s.h / 2, kind: e.kind })
      if (g.lives <= 0) {
        g.dead = true
        events.push({ type: 'dead' })
        return events
      }
    }
  }
  g.entities = g.entities.filter(e => e.x > -60 && !(e.done && (e.kind === 'carrot' || e.kind === 'food')))

  if (!g.missionDone && missionProgress(g) >= g.mission.target) {
    g.missionDone = true
    g.score += 50
    events.push({ type: 'mission' })
  }
  return events
}

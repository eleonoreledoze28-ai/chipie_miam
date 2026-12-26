import { dayKey, mulberry32, seedFromString, yesterdayKey } from '../MemoryPage/memory'

export type Mode = 'classic' | 'zen' | 'rafale'
export type TerrainId = 'jardin' | 'potager' | 'neige' | 'nuit'
export type Kind = 'awake' | 'sleep' | 'gold' | 'carrot' | 'mole' | 'heart' | 'baby'
export type PowerId = 'hammer' | 'hourglass' | 'love'
export type RuleId = 'nosleep' | 'carrots' | 'gold2' | 'combo3' | 'score200' | 'family'

export const DURATION = 30
export const ZEN_LIVES = 3
export const HOLES = 9

export const MODES: { id: Mode; label: string; emoji: string; desc: string }[] = [
  { id: 'classic', label: 'Classique', emoji: '⏱️', desc: '30 secondes' },
  { id: 'zen', label: 'Zen', emoji: '🧘', desc: 'Sans chrono, 3 cœurs' },
  { id: 'rafale', label: 'Rafale', emoji: '⚡', desc: 'De plus en plus vite' },
]

export interface Terrain {
  id: TerrainId
  label: string
  emoji: string
  /** meilleur score (tous modes) à atteindre pour le débloquer */
  unlock: number
  /** multiplicateur de durées : plus petit = plus rapide */
  speed: number
  desc: string
  dirt: string
  dirtDark: string
}

export const TERRAINS: Terrain[] = [
  { id: 'jardin', label: 'Jardin', emoji: '🌳', unlock: 0, speed: 1, desc: 'Le terrain tranquille', dirt: '#8b5a34', dirtDark: '#4a2e18' },
  { id: 'potager', label: 'Potager', emoji: '🥕', unlock: 150, speed: 0.95, desc: 'Plein de carottes', dirt: '#7a4b2a', dirtDark: '#3e2412' },
  { id: 'neige', label: 'Neige', emoji: '⛄', unlock: 400, speed: 0.9, desc: 'Ça glisse vite', dirt: '#9fb4c4', dirtDark: '#52687a' },
  { id: 'nuit', label: 'Nuit', emoji: '🌙', unlock: 700, speed: 0.85, desc: 'Beaucoup de dormeuses', dirt: '#4a3a5a', dirtDark: '#1c1228' },
]
export const terrainOf = (id: TerrainId) => TERRAINS.find(t => t.id === id) ?? TERRAINS[0]
export const unlockedTerrains = (bestAny: number) => TERRAINS.filter(t => bestAny >= t.unlock)

// ===== Visiteurs =====
export interface KindInfo { label: string; points: number; good: boolean; desc: string }
export const KINDS: Record<Kind, KindInfo> = {
  awake: { label: 'Chipie', points: 10, good: true, desc: '+10' },
  baby: { label: 'Bébé', points: 15, good: true, desc: '+15' },
  carrot: { label: 'Carotte', points: 20, good: true, desc: '+20' },
  gold: { label: 'Chipie dorée', points: 50, good: true, desc: '+50' },
  heart: { label: 'Cœur', points: 0, good: true, desc: '+5 s' },
  sleep: { label: 'Endormie', points: -10, good: false, desc: '−10' },
  mole: { label: 'Taupe farceuse', points: -15, good: false, desc: '−15' },
}
export const KIND_ORDER: Kind[] = ['awake', 'baby', 'carrot', 'gold', 'heart', 'sleep', 'mole']

// ===== Combos =====
export const MAX_MULT = 5
export const multOf = (combo: number) => Math.min(MAX_MULT, 1 + Math.floor(combo / 5))
export const FAMILY_BONUS = 30

// ===== Statistiques d'une partie =====
export interface GameStats {
  caresses: number
  wakeUps: number
  moles: number
  carrots: number
  carrotsSpawned: number
  golds: number
  hearts: number
  families: number
  maxCombo: number
  maxMult: number
  powersUsed: number
}
export const emptyStats = (): GameStats => ({
  caresses: 0, wakeUps: 0, moles: 0, carrots: 0, carrotsSpawned: 0, golds: 0, hearts: 0, families: 0, maxCombo: 0, maxMult: 1, powersUsed: 0,
})

// ===== Étoiles =====
const STAR_STEPS: Record<Mode, [number, number, number]> = {
  classic: [150, 400, 800],
  rafale: [150, 400, 800],
  zen: [150, 500, 1000],
}
export function starsOf(mode: Mode, score: number): 0 | 1 | 2 | 3 {
  const [a, b, c] = STAR_STEPS[mode]
  return score >= c ? 3 : score >= b ? 2 : score >= a ? 1 : 0
}
export function nextStarAt(mode: Mode, score: number): number | null {
  return STAR_STEPS[mode].find(s => score < s) ?? null
}

// ===== Pouvoirs =====
export type Powers = Record<PowerId, number>
export const POWER_INFO: Record<PowerId, { label: string; emoji: string; desc: string }> = {
  hammer: { label: 'Marteau à plumes', emoji: '🪶', desc: 'Caresse tout le plateau' },
  hourglass: { label: 'Sablier', emoji: '⏳', desc: 'Ralentit 5 secondes' },
  love: { label: 'Coup de cœur', emoji: '💖', desc: '+5 s (ou +1 cœur)' },
}
export const POWER_IDS: PowerId[] = ['hammer', 'hourglass', 'love']

/** Pouvoirs gagnés selon les étoiles */
export function powerReward(stars: number, rand: () => number = Math.random): PowerId[] {
  const n = stars >= 3 ? 2 : stars === 2 ? 1 : stars === 1 && rand() < 0.4 ? 1 : 0
  return Array.from({ length: n }, () => POWER_IDS[Math.floor(rand() * POWER_IDS.length)])
}

// ===== Défi du jour =====
export interface Rule { label: string; goal: string; check: (s: GameStats, score: number) => boolean; progress: (s: GameStats, score: number) => string }
export const RULES: Record<RuleId, Rule> = {
  nosleep: { label: 'Ne réveille aucune endormie', goal: 'au moins 10 caresses, sans réveiller personne', check: s => s.wakeUps === 0 && s.caresses >= 10, progress: s => `${s.caresses} caresses · ${s.wakeUps} réveil${s.wakeUps > 1 ? 's' : ''}` },
  carrots: { label: 'Croque 8 carottes', goal: '8 carottes', check: s => s.carrots >= 8, progress: s => `🥕 ${s.carrots}/8` },
  gold2: { label: 'Attrape 2 Chipie dorées', goal: '2 Chipie dorées', check: s => s.golds >= 2, progress: s => `✨ ${s.golds}/2` },
  combo3: { label: 'Atteins le multiplicateur x3', goal: 'multiplicateur x3', check: s => s.maxMult >= 3, progress: s => `🔥 x${s.maxMult}/3` },
  score200: { label: 'Marque 400 points', goal: '400 points', check: (_s, sc) => sc >= 400, progress: (_s, sc) => `⭐ ${sc}/400` },
  family: { label: 'Réunis une famille', goal: 'une famille réunie', check: s => s.families >= 1, progress: s => `👨‍👩‍👧 ${s.families}/1` },
}
const RULE_IDS: RuleId[] = ['nosleep', 'carrots', 'gold2', 'combo3', 'score200', 'family']

export interface Daily { date: string; terrain: TerrainId; rule: RuleId; done: boolean; streak: number; lastDone: string | null }

// ===== Badges =====
export interface BadgeCtx { stats: GameStats; score: number; stars: number; mode: Mode; terrains: number; streak: number }
export interface Badge { id: string; label: string; emoji: string; desc: string; test: (c: BadgeCtx) => boolean }
export const BADGES: Badge[] = [
  { id: 'chain20', label: 'Enchaînement', emoji: '🔗', desc: '20 caresses d’affilée', test: c => c.stats.maxCombo >= 20 },
  { id: 'nowake', label: 'Sans bruit', emoji: '🤫', desc: '15 caresses sans réveiller personne', test: c => c.stats.wakeUps === 0 && c.stats.caresses >= 15 },
  { id: 'carrots', label: '100 % carottes', emoji: '🥕', desc: 'Croque toutes les carottes d’une partie (3 au moins)', test: c => c.stats.carrotsSpawned >= 3 && c.stats.carrots === c.stats.carrotsSpawned },
  { id: 'gold', label: 'Chipie dorée', emoji: '✨', desc: 'Attrape une Chipie dorée', test: c => c.stats.golds >= 1 },
  { id: 'family', label: 'Grande famille', emoji: '👨‍👩‍👧', desc: 'Réunis 3 familles en une partie', test: c => c.stats.families >= 3 },
  { id: 'x5', label: 'Multiplicateur x5', emoji: '🔥', desc: 'Atteins le multiplicateur maximum', test: c => c.stats.maxMult >= 5 },
  { id: 'stars3', label: 'Trois étoiles', emoji: '🌟', desc: 'Gagne 3 étoiles', test: c => c.stars >= 3 },
  { id: 'power', label: 'Magicienne', emoji: '🪄', desc: 'Utilise 3 pouvoirs dans une partie', test: c => c.stats.powersUsed >= 3 },
  { id: 'terrains', label: 'Exploratrice', emoji: '🗺️', desc: 'Débloque tous les terrains', test: c => c.terrains >= TERRAINS.length },
  { id: 'streak3', label: 'Série de 3 jours', emoji: '📅', desc: 'Réussis le défi 3 jours de suite', test: c => c.streak >= 3 },
]

// ===== Stockage =====
const BEST_KEY = 'chipie-taupe-best-v2'
const OLD_BEST_KEY = 'chipie-taupiniere-best'
const POWERS_KEY = 'chipie-taupe-powers'
const BADGES_KEY = 'chipie-taupe-badges'
const DAILY_KEY = 'chipie-taupe-daily'
const MUTE_KEY = 'chipie-taupe-muted'
const PREFS_KEY = 'chipie-taupe-prefs'

function readJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback } catch { return fallback }
}
function writeJson(key: string, v: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(v)); return true } catch { return false }
}

export const recordKey = (mode: Mode, terrain: TerrainId) => `${mode}:${terrain}`

export function loadBests(): Record<string, number> {
  const all = readJson<Record<string, number>>(BEST_KEY, {})
  // l'ancien record du jeu devient celui du mode Classique au Jardin
  try {
    const old = parseInt(localStorage.getItem(OLD_BEST_KEY) || '0', 10) || 0
    if (old > (all['classic:jardin'] ?? 0)) all['classic:jardin'] = old
  } catch { /* rien */ }
  return all
}
export const bestAny = (bests: Record<string, number>) => Math.max(0, ...Object.values(bests))
/** Enregistre un score ; renvoie vrai si c'est un nouveau record */
export function saveBest(mode: Mode, terrain: TerrainId, score: number): boolean {
  const all = loadBests()
  const k = recordKey(mode, terrain)
  if (score <= (all[k] ?? 0)) return false
  all[k] = score
  writeJson(BEST_KEY, all)
  return true
}

export const DEFAULT_POWERS: Powers = { hammer: 1, hourglass: 1, love: 1 }
export const loadPowers = (): Powers => ({ ...DEFAULT_POWERS, ...readJson<Partial<Powers>>(POWERS_KEY, {}) })
export const savePowers = (p: Powers) => writeJson(POWERS_KEY, p)

export const loadBadges = () => readJson<Record<string, string>>(BADGES_KEY, {})
export function addBadges(ids: string[]) {
  const all = loadBadges()
  const date = dayKey()
  for (const id of ids) all[id] = date
  writeJson(BADGES_KEY, all)
}

export const isMuted = () => { try { return localStorage.getItem(MUTE_KEY) === '1' } catch { return false } }
export const setMuted = (m: boolean) => { try { localStorage.setItem(MUTE_KEY, m ? '1' : '0') } catch { /* rien */ } }

export interface Prefs { mode: Mode; terrain: TerrainId }
export const loadPrefs = (): Prefs => ({ mode: 'classic', terrain: 'jardin', ...readJson<Partial<Prefs>>(PREFS_KEY, {}) })
export const savePrefs = (p: Prefs) => writeJson(PREFS_KEY, p)

function makeDaily(prev: Daily | null, best: number): Daily {
  const date = dayKey()
  const rand = mulberry32(seedFromString(`taupe-${date}`))
  const open = unlockedTerrains(best)
  const terrain = open[Math.floor(rand() * open.length)].id
  const rule = RULE_IDS[Math.floor(rand() * RULE_IDS.length)]
  return { date, terrain, rule, done: false, streak: prev?.streak ?? 0, lastDone: prev?.lastDone ?? null }
}

/** Défi d'aujourd'hui (créé au premier appel de la journée) */
export function getDaily(): Daily {
  const saved = readJson<Daily | null>(DAILY_KEY, null)
  if (saved && saved.date === dayKey()) return saved
  const fresh = makeDaily(saved, bestAny(loadBests()))
  writeJson(DAILY_KEY, fresh)
  return fresh
}
export const liveStreak = (d: Daily) => (d.lastDone === dayKey() || d.lastDone === yesterdayKey() ? d.streak : 0)
export function completeDaily(d: Daily): Daily {
  const streak = d.lastDone === yesterdayKey() ? d.streak + 1 : d.lastDone === dayKey() ? d.streak : 1
  const next = { ...d, done: true, streak, lastDone: dayKey() }
  writeJson(DAILY_KEY, next)
  return next
}

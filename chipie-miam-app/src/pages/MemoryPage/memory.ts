import { VEGETAUX, type Vegetal } from '../../data/vegetaux'

/** Règles, tirage des cartes et sauvegardes du Memory (sans React, testable seul). */

export type Level = 'easy' | 'normal' | 'hard' | 'expert'
export type Mode = 'classic' | 'timeattack' | 'flash' | 'lives' | 'mystery'
export type PowerId = 'hint' | 'peek' | 'freeze'

export interface LevelCfg { pairs: number; cols: number; label: string; emoji: string; ratio: number }

export const LEVELS: Record<Level, LevelCfg> = {
  easy:   { pairs: 4,  cols: 4, label: 'Facile',    emoji: '🌱', ratio: 0.9 },
  normal: { pairs: 6,  cols: 4, label: 'Normal',    emoji: '🌿', ratio: 0.9 },
  hard:   { pairs: 10, cols: 5, label: 'Difficile', emoji: '🔥', ratio: 0.92 },
  expert: { pairs: 12, cols: 6, label: 'Expert',    emoji: '👑', ratio: 0.92 },
}
export const LEVEL_IDS: Level[] = ['easy', 'normal', 'hard', 'expert']

/** Le défi du jour : même plateau pour tout le monde, un seul essai. */
export const DAILY_CFG: LevelCfg = { pairs: 8, cols: 4, label: 'Défi du jour', emoji: '📅', ratio: 0.95 }

export const MODES: { id: Mode; label: string; emoji: string; desc: string }[] = [
  { id: 'classic',    label: 'Classique',        emoji: '🧠', desc: 'Trouve toutes les paires' },
  { id: 'timeattack', label: 'Contre la montre', emoji: '⏱️', desc: '+5 s par paire trouvée' },
  { id: 'flash',      label: 'Mémoire éclair',   emoji: '⚡', desc: 'Les cartes se montrent un instant' },
  { id: 'lives',      label: '3 vies',           emoji: '💖', desc: 'Chaque erreur coûte un cœur' },
  { id: 'mystery',    label: 'Mystère',          emoji: '🕵️', desc: 'Les photos sont des silhouettes' },
]

export interface Card { id: string; vegetalId: string; kind: 'image' | 'name' }

// ===== Tirage =====
export function seedFromString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const POOL: Vegetal[] = VEGETAUX.filter(v => v.image && !v.image.includes('placeholder'))
export const POOL_SIZE = POOL.length

export function makeDeck(pairs: number, rand: () => number): { deck: Card[]; vegetals: Vegetal[] } {
  const vegetals = shuffle(POOL, rand).slice(0, pairs)
  const deck: Card[] = []
  vegetals.forEach((v, i) => {
    deck.push({ id: `i${i}`, vegetalId: v.id, kind: 'image' })
    deck.push({ id: `n${i}`, vegetalId: v.id, kind: 'name' })
  })
  return { deck: shuffle(deck, rand), vegetals }
}

// ===== Scores =====
export const MAX_COMBO = 5
export const pairGain = (combo: number) => 100 * Math.min(MAX_COMBO, Math.max(1, combo))
export const POWER_COST = 50

/** Temps de référence en secondes pour le bonus de rapidité */
export const parTime = (pairs: number) => pairs * 9 + 8
export const timeAttackStart = (pairs: number) => pairs * 8 + 14
export const TIME_BONUS_PER_PAIR = 5
export const flashMs = (pairs: number) => 1400 + pairs * 340

export function stars(moves: number, pairs: number): 1 | 2 | 3 {
  return moves <= pairs * 2 ? 3 : moves <= pairs * 3 ? 2 : 1
}

export function timeBonus(secondsLeftOrUnder: number): number {
  return Math.max(0, Math.round(secondsLeftOrUnder)) * 5
}

// ===== Sauvegardes =====
const REC_KEY = 'chipie-memory-records-v2'
const SEEN_KEY = 'chipie-memory-seen'
const POWERS_KEY = 'chipie-memory-powers'
const DAILY_KEY = 'chipie-memory-daily'
const MUTE_KEY = 'chipie-memory-muted'
const GAMES_KEY = 'chipie-memory-games'

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch { return fallback }
}
function writeJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* stockage indisponible */ }
}

export interface Rec { score: number; time: number; moves: number; stars: number }
export const recordKey = (mode: Mode, level: Level) => `${mode}:${level}`

export const loadRecords = () => readJson<Record<string, Rec>>(REC_KEY, {})
/** Enregistre si c'est mieux ; renvoie vrai pour un nouveau record */
export function saveRecord(key: string, rec: Rec): boolean {
  const all = loadRecords()
  if (all[key] && all[key].score >= rec.score) return false
  all[key] = rec
  writeJson(REC_KEY, all)
  return true
}

export const loadSeen = () => new Set(readJson<string[]>(SEEN_KEY, []))
export function addSeen(ids: string[]): number {
  const s = loadSeen()
  const before = s.size
  ids.forEach(i => s.add(i))
  writeJson(SEEN_KEY, [...s])
  return s.size - before
}

export type Powers = Record<PowerId, number>
export const DEFAULT_POWERS: Powers = { hint: 3, peek: 2, freeze: 2 }
export const loadPowers = (): Powers => ({ ...DEFAULT_POWERS, ...readJson<Partial<Powers>>(POWERS_KEY, {}) })
export const savePowers = (p: Powers) => writeJson(POWERS_KEY, p)

export const POWER_INFO: Record<PowerId, { label: string; emoji: string; desc: string }> = {
  hint:   { label: 'Indice', emoji: '💡', desc: 'Montre une paire 1 s' },
  peek:   { label: 'Regard', emoji: '👀', desc: 'Retourne tout 2 s' },
  freeze: { label: 'Gel',    emoji: '🧊', desc: 'Gèle le chrono 8 s' },
}

/** Récompense de fin de partie : les belles parties donnent des pouvoirs. */
export function powerReward(starCount: number, rand: () => number = Math.random): Partial<Powers> {
  const ids: PowerId[] = ['hint', 'peek', 'freeze']
  const gain: Partial<Powers> = {}
  const add = (id: PowerId) => { gain[id] = (gain[id] ?? 0) + 1 }
  if (starCount >= 3) { add('hint'); add(ids[Math.floor(rand() * 3)]) }
  else if (starCount === 2) add('hint')
  return gain
}

export interface Daily { date: string; score: number; stars: number; moves: number; time: number; streak: number }
export const loadDaily = () => readJson<Daily | null>(DAILY_KEY, null)
export const saveDaily = (d: Daily) => writeJson(DAILY_KEY, d)

export const isMuted = () => { try { return localStorage.getItem(MUTE_KEY) === '1' } catch { return false } }
export const setMuted = (m: boolean) => { try { localStorage.setItem(MUTE_KEY, m ? '1' : '0') } catch { /* rien */ } }

export const loadGames = () => { try { return parseInt(localStorage.getItem(GAMES_KEY) || '0', 10) || 0 } catch { return 0 } }
export const bumpGames = () => { try { localStorage.setItem(GAMES_KEY, String(loadGames() + 1)) } catch { /* rien */ } }

export const dayKey = (d = new Date()) => d.toISOString().split('T')[0]
export const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d) }

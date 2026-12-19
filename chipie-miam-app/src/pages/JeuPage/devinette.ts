import { CATEGORIES, VEGETAUX, type Vegetal } from '../../data/vegetaux'
import { shuffle, dayKey, yesterdayKey } from '../MemoryPage/memory'

/** Règles, questions et sauvegardes de la Devinette Photo (sans React). */

export type Level = 'easy' | 'normal' | 'hard'
export type Mode = 'classic' | 'relax' | 'survie' | 'blitz'
export type QType = 'name' | 'allowed' | 'category' | 'intruder'
export type PowerId = 'fifty' | 'hint' | 'time'

export interface LevelCfg {
  choices: number; label: string; emoji: string; desc: string; sameCategory: boolean
  /** départ de la révélation : flou (px), zoom, durée (ms) */
  blur: number; zoom: number; revealMs: number
}

export const LEVELS: Record<Level, LevelCfg> = {
  easy:   { choices: 2, label: 'Facile',    emoji: '🌱', desc: '2 choix, légère brume',        sameCategory: false, blur: 9,  zoom: 1,   revealMs: 5000 },
  normal: { choices: 4, label: 'Normal',    emoji: '🌿', desc: '4 choix, photo qui se dévoile', sameCategory: false, blur: 0,  zoom: 3.2, revealMs: 9000 },
  hard:   { choices: 6, label: 'Difficile', emoji: '🔥', desc: '6 choix, même famille, flou',  sameCategory: true,  blur: 22, zoom: 2,   revealMs: 12000 },
}
export const LEVEL_IDS: Level[] = ['easy', 'normal', 'hard']
export const DAILY_LEVEL: Level = 'normal'

export const MODES: { id: Mode; label: string; emoji: string; desc: string }[] = [
  { id: 'classic', label: 'Classique',  emoji: '🎯', desc: '10 questions, 20 s chacune' },
  { id: 'relax',   label: 'Sans chrono', emoji: '🧘', desc: '10 questions, prends ton temps' },
  { id: 'survie',  label: 'Survie',     emoji: '💖', desc: '3 vies, jusqu’à la première défaite' },
  { id: 'blitz',   label: 'Blitz',      emoji: '⚡', desc: '60 s, une erreur coûte 5 s' },
]

export const QUESTIONS_PER_GAME = 10
export const QUESTION_SECONDS = 20
export const BLITZ_SECONDS = 60
export const BLITZ_PENALTY_MS = 5000
export const MAX_LIVES = 3
export const POWER_COST = 50
export const timed = (m: Mode) => m === 'classic' || m === 'survie'
export const endless = (m: Mode) => m === 'survie' || m === 'blitz'

export interface Opt { id: string; label: string; emoji?: string; vegetal?: Vegetal }
export interface Question {
  type: QType
  vegetal: Vegetal
  prompt: string
  options: Opt[]
  correctId: string
  hasPhoto: boolean
  hintLetter: string | null
  explain: string
}

const POOL: Vegetal[] = VEGETAUX.filter(v => v.image && !v.image.includes('placeholder'))
export const POOL_SIZE = POOL.length
export const POOL_LIST = POOL
const catOf = (id: string) => CATEGORIES.find(c => c.id === id)!

const ALLOWED: Opt[] = [
  { id: 'aucune', label: 'Oui, à volonté', emoji: '🟢' },
  { id: 'petite_quantite', label: 'Petite quantité', emoji: '🟠' },
  { id: 'a_eviter', label: 'À éviter', emoji: '🔴' },
]

type Rand = () => number
const pick = <T,>(a: T[], rand: Rand): T => a[Math.floor(rand() * a.length)]

function pickType(rand: Rand): QType {
  const r = rand()
  return r < 0.5 ? 'name' : r < 0.72 ? 'allowed' : r < 0.88 ? 'category' : 'intruder'
}

export function makeQuestion(level: Level, rand: Rand, exclude: Set<string>): Question {
  const cfg = LEVELS[level]
  const fresh = POOL.filter(v => !exclude.has(v.id))
  const from = fresh.length > 20 ? fresh : POOL
  const type = pickType(rand)

  if (type === 'allowed') {
    const r = rand()
    const cls = r < 0.4 ? 'aucune' : r < 0.75 ? 'petite_quantite' : 'a_eviter'
    const cands = from.filter(v => v.restriction === cls)
    const v = pick(cands.length ? cands : from, rand)
    const label = ALLOWED.find(o => o.id === v.restriction)!.label
    return {
      type, vegetal: v, prompt: 'Chipie peut-elle en manger ?', options: ALLOWED, correctId: v.restriction,
      hasPhoto: true, hintLetter: null, explain: `${v.nom} : ${label.toLowerCase()}`,
    }
  }

  if (type === 'category') {
    const v = pick(from, rand)
    const n = level === 'easy' ? 3 : 4
    const others = shuffle(CATEGORIES.filter(c => c.id !== v.categorie), rand).slice(0, n - 1)
    const options = shuffle([catOf(v.categorie), ...others], rand).map(c => ({ id: c.id, label: c.nom, emoji: c.emoji }))
    return {
      type, vegetal: v, prompt: 'Dans quelle famille ?', options, correctId: v.categorie, hasPhoto: true,
      hintLetter: catOf(v.categorie).nom[0], explain: `${v.nom} : ${catOf(v.categorie).nom}`,
    }
  }

  if (type === 'intruder') {
    const counts = new Map<string, Vegetal[]>()
    POOL.forEach(v => counts.set(v.categorie, [...(counts.get(v.categorie) ?? []), v]))
    const cats = [...counts.entries()].filter(([, l]) => l.length >= 3)
    const [catId, list] = pick(cats, rand)
    const three = shuffle(list.filter(v => !exclude.has(v.id) || list.length < 6), rand).slice(0, 3)
    const odd = pick(POOL.filter(v => v.categorie !== catId && !exclude.has(v.id)), rand)
    const options = shuffle([...three, odd], rand).map(v => ({ id: v.id, label: v.nom, vegetal: v }))
    return {
      type, vegetal: odd, prompt: `Trouve l’intrus : 3 viennent de la famille « ${catOf(catId).nom} »`, options, correctId: odd.id,
      hasPhoto: false, hintLetter: null, explain: `L’intrus : ${odd.nom} (${catOf(odd.categorie).nom})`,
    }
  }

  const correct = pick(from, rand)
  let wrongPool = POOL.filter(v => v.id !== correct.id)
  if (cfg.sameCategory) {
    const same = wrongPool.filter(v => v.categorie === correct.categorie)
    if (same.length >= cfg.choices - 1) wrongPool = same
  } else if (level === 'easy') {
    const diff = wrongPool.filter(v => v.categorie !== correct.categorie)
    if (diff.length >= cfg.choices - 1) wrongPool = diff
  }
  const options = shuffle([correct, ...shuffle(wrongPool, rand).slice(0, cfg.choices - 1)], rand)
    .map(v => ({ id: v.id, label: v.nom }))
  return {
    type: 'name', vegetal: correct, prompt: 'Quel est cet aliment ?', options, correctId: correct.id, hasPhoto: true,
    hintLetter: correct.nom[0], explain: `C’était ${correct.nom}`,
  }
}

// ===== Révélation et scores =====
export const revealProgress = (ms: number, level: Level) => Math.min(1, ms / LEVELS[level].revealMs)

export const MAX_MULT = 3
export const multiplier = (streak: number) => Math.min(MAX_MULT, 1 + Math.max(0, streak - 1) * 0.5)
/** 100 points + jusqu'à 100 de bonus selon la rapidité, multipliés par la série */
export const answerGain = (progress: number, streak: number) =>
  Math.round((100 + Math.round(100 * (1 - progress))) * multiplier(streak))

export function starsFor(mode: Mode, correct: number): number {
  if (correct <= 0) return 0
  if (mode === 'classic' || mode === 'relax') return correct >= 9 ? 3 : correct >= 7 ? 2 : 1
  if (mode === 'survie') return correct >= 15 ? 3 : correct >= 8 ? 2 : 1
  return correct >= 14 ? 3 : correct >= 8 ? 2 : 1
}

export function powerReward(stars: number, rand: Rand = Math.random): Partial<Record<PowerId, number>> {
  const ids: PowerId[] = ['fifty', 'hint', 'time']
  const g: Partial<Record<PowerId, number>> = {}
  const add = (id: PowerId) => { g[id] = (g[id] ?? 0) + 1 }
  if (stars >= 3) { add('fifty'); add(ids[Math.floor(rand() * 3)]) } else if (stars === 2) add('hint')
  return g
}

export const POWER_INFO: Record<PowerId, { label: string; emoji: string; desc: string }> = {
  fifty: { label: '50/50',  emoji: '🎯', desc: 'Retire la moitié des mauvaises réponses' },
  hint:  { label: 'Indice', emoji: '💡', desc: 'Dévoile la photo et la première lettre' },
  time:  { label: '+10 s',  emoji: '⏱️', desc: 'Ajoute 10 secondes' },
}
export type Powers = Record<PowerId, number>
export const DEFAULT_POWERS: Powers = { fifty: 3, hint: 3, time: 2 }

// ===== Sauvegardes =====
const REC_KEY = 'chipie-devinette-records'
const KNOWN_KEY = 'chipie-devinette-known'
const POWERS_KEY = 'chipie-devinette-powers'
const DAILY_KEY = 'chipie-devinette-daily'
const MUTE_KEY = 'chipie-devinette-muted'
const GAMES_KEY = 'chipie-devinette-games'

function readJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback } catch { return fallback }
}
function writeJson(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* stockage indisponible */ } }

export interface Rec { score: number; correct: number; stars: number }
export const recordKey = (mode: Mode, level: Level) => `${mode}:${level}`
export const loadRecords = () => readJson<Record<string, Rec>>(REC_KEY, {})
export function saveRecord(key: string, rec: Rec): boolean {
  const all = loadRecords()
  if (rec.score <= 0 || (all[key] && all[key].score >= rec.score)) return false
  all[key] = rec
  writeJson(REC_KEY, all)
  return true
}

export const loadKnown = () => new Set(readJson<string[]>(KNOWN_KEY, []))
export function addKnown(ids: string[]): number {
  const s = loadKnown(); const before = s.size
  ids.forEach(i => s.add(i))
  writeJson(KNOWN_KEY, [...s])
  return s.size - before
}

export const loadPowers = (): Powers => ({ ...DEFAULT_POWERS, ...readJson<Partial<Powers>>(POWERS_KEY, {}) })
export const savePowers = (p: Powers) => writeJson(POWERS_KEY, p)

export interface Daily { date: string; score: number; stars: number; correct: number; streak: number }
export const loadDaily = () => readJson<Daily | null>(DAILY_KEY, null)
export const saveDaily = (d: Daily) => writeJson(DAILY_KEY, d)
export { dayKey, yesterdayKey }

export const isMuted = () => { try { return localStorage.getItem(MUTE_KEY) === '1' } catch { return false } }
export const setMuted = (m: boolean) => { try { localStorage.setItem(MUTE_KEY, m ? '1' : '0') } catch { /* rien */ } }
export const loadGames = () => { try { return parseInt(localStorage.getItem(GAMES_KEY) || '0', 10) || 0 } catch { return 0 } }
export const bumpGames = () => { try { localStorage.setItem(GAMES_KEY, String(loadGames() + 1)) } catch { /* rien */ } }

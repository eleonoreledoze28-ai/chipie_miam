import { dayKey, mulberry32, seedFromString, yesterdayKey } from '../MemoryPage/memory'
import { LESSONS, lessonOf } from './lessons'

export type GuideMode = 'full' | 'fade' | 'none'
export type Rule = 'free' | 'colors3' | 'fills3' | 'rapid'

export const GUIDE_MODES: { id: GuideMode; label: string; emoji: string; desc: string }[] = [
  { id: 'full', label: 'Guidé', emoji: '🧭', desc: 'Le guide reste visible' },
  { id: 'fade', label: 'Estompé', emoji: '🌫️', desc: 'Le guide s’efface peu à peu' },
  { id: 'none', label: 'Sans guide', emoji: '🧠', desc: 'Tu dessines de mémoire' },
]

export const PALETTE = [
  '#2a1a10', '#f5f0e8', '#ffb3c8', '#f06080', '#c89060', '#f0a050',
  '#b8a8f8', '#80e8b8', '#f8e060', '#80c8f8', '#ff6b6b', '#4cd964',
]
export const RAINBOW = 'rainbow'

// ===== Stockage =====
const DONE_KEY = 'chipie-dessin-progress'
const OLD_DONE_KEY = 'chipie-dessin-done'
const WORKS_KEY = 'chipie-dessin-works'
const DAILY_KEY = 'chipie-dessin-daily'
const BEST_KEY = 'chipie-dessin-best'
const MUTE_KEY = 'chipie-dessin-muted'
const PREFS_KEY = 'chipie-dessin-prefs'
export const MAX_WORKS = 30

function readJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback } catch { return fallback }
}
function writeJson(key: string, v: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(v)); return true } catch { return false }
}

export function loadDone(): string[] {
  const done = readJson<string[]>(DONE_KEY, [])
  try { if (localStorage.getItem(OLD_DONE_KEY) === '1' && !done.includes('face')) done.push('face') } catch { /* rien */ }
  return done
}
export function markDone(id: string): string[] {
  const done = loadDone()
  if (!done.includes(id)) done.push(id)
  writeJson(DONE_KEY, done)
  return done
}
export const isUnlocked = (id: string, done: string[]) => done.length >= (lessonOf(id)?.need ?? 0)
export const allDone = (done: string[]) => LESSONS.every(l => done.includes(l.id))

export const isMuted = () => { try { return localStorage.getItem(MUTE_KEY) === '1' } catch { return false } }
export const setMuted = (m: boolean) => { try { localStorage.setItem(MUTE_KEY, m ? '1' : '0') } catch { /* rien */ } }

export interface Prefs { mode: GuideMode; grid: boolean; chrono: boolean }
export const loadPrefs = (): Prefs => ({ mode: 'full', grid: false, chrono: false, ...readJson<Partial<Prefs>>(PREFS_KEY, {}) })
export const savePrefs = (p: Prefs) => writeJson(PREFS_KEY, p)

export const loadBest = () => readJson<Record<string, number>>(BEST_KEY, {})
/** Enregistre un temps (en secondes) ; renvoie vrai si c'est un nouveau record */
export function saveBest(id: string, sec: number): boolean {
  const all = loadBest()
  if (all[id] !== undefined && all[id] <= sec) return false
  all[id] = sec
  writeJson(BEST_KEY, all)
  return true
}

// ===== Mes dessins =====
export interface Work { id: string; lesson: string; date: string; img: string; mode: GuideMode; challenge: boolean }
export const loadWorks = () => readJson<Work[]>(WORKS_KEY, [])
export function saveWork(w: Work): boolean {
  const all = loadWorks()
  all.unshift(w)
  return writeJson(WORKS_KEY, all.slice(0, MAX_WORKS))
}
export function deleteWork(id: string) { writeJson(WORKS_KEY, loadWorks().filter(w => w.id !== id)) }

// ===== Défi du jour =====
export interface Daily {
  date: string
  lesson: string
  mode: GuideMode
  rule: Rule
  /** nombre de secondes max pour la règle « rapide » */
  limit: number
  done: boolean
  streak: number
  lastDone: string | null
}

export const RULE_TEXT: Record<Rule, string> = {
  free: 'comme tu veux',
  colors3: 'avec au moins 3 couleurs',
  fills3: 'et colorie au moins 3 zones',
  rapid: 'avant la fin du temps',
}

export function ruleLabel(d: Pick<Daily, 'rule' | 'limit'>): string {
  if (d.rule === 'rapid') return `en moins de ${Math.floor(d.limit / 60)} min ${String(d.limit % 60).padStart(2, '0')} s`
  return RULE_TEXT[d.rule]
}

function makeDaily(prev: Daily | null, doneIds: string[]): Daily {
  const date = dayKey()
  const rand = mulberry32(seedFromString(`dessin-${date}`))
  const open = LESSONS.filter(l => doneIds.length >= l.need)
  const lesson = open[Math.floor(rand() * open.length)]
  const mode = (['full', 'fade', 'none'] as const)[Math.floor(rand() * 3)]
  const rule = (['free', 'colors3', 'fills3', 'rapid'] as const)[Math.floor(rand() * 4)]
  const limit = Math.max(90, lesson.steps.length * 25)
  return { date, lesson: lesson.id, mode, rule, limit, done: false, streak: prev?.streak ?? 0, lastDone: prev?.lastDone ?? null }
}

/** Défi d'aujourd'hui (créé au premier appel de la journée) */
export function getDaily(): Daily {
  const saved = readJson<Daily | null>(DAILY_KEY, null)
  if (saved && saved.date === dayKey()) return saved
  const fresh = makeDaily(saved, loadDone())
  writeJson(DAILY_KEY, fresh)
  return fresh
}
export const saveDaily = (d: Daily) => writeJson(DAILY_KEY, d)

/** Série affichée : elle retombe à 0 si on a raté hier */
export const liveStreak = (d: Daily) => (d.lastDone === dayKey() || d.lastDone === yesterdayKey() ? d.streak : 0)

export function completeDaily(d: Daily): Daily {
  const streak = d.lastDone === yesterdayKey() ? d.streak + 1 : d.lastDone === dayKey() ? d.streak : 1
  const next = { ...d, done: true, streak, lastDone: dayKey() }
  saveDaily(next)
  return next
}

export interface Stats { colors: number; fills: number; drawSec: number }
/** Vérifie le défi ; renvoie null si réussi, sinon ce qui manque */
export function checkDaily(d: Daily, s: Stats): string | null {
  if (d.rule === 'colors3' && s.colors < 3) return `Il fallait au moins 3 couleurs (tu en as utilisé ${s.colors}).`
  if (d.rule === 'fills3' && s.fills < 3) return `Il fallait colorier au moins 3 zones (tu en as colorié ${s.fills}).`
  if (d.rule === 'rapid' && s.drawSec > d.limit) return `Trop lent cette fois : ${fmtTime(s.drawSec)} pour ${fmtTime(d.limit)} maximum.`
  return null
}

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function fmtDate(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
}

export { dayKey }

export const lessonCount = (n: number) => (n === 1 ? 'Termine 1 dessin' : `Termine ${n} dessins`)
